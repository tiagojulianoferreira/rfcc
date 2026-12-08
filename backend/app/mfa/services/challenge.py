"""
Emissao e validacao de desafios de segundo fator.

Um desafio e criado apos a senha correta e consumido quando o usuario
informa o codigo correto. Expira em MFA_OTP_TTL_MINUTES (padrao 10) e
aceita no maximo MFA_CHALLENGE_MAX_ATTEMPTS (padrao 5) tentativas.

Metodos suportados:
- 'email': codigo numerico de 6 digitos, enviado por e-mail.
- 'totp': codigo gerado pelo app autenticador do usuario, validado
  contra o segredo cifrado em `usuarios.totp_secret_encrypted`.

Fluxos de consumo de desafio:
- `verify_challenge`: usa o codigo do metodo ativo (email ou totp);
- `verify_recovery_code_for_challenge`: usa um codigo de recuperacao
  como alternativa, quando o usuario nao tem acesso ao segundo fator.

Este servico faz commit em todas as transicoes de estado (criacao,
consumo, falha) e levanta MfaError em falha de negocio. A rota que o
chama traduz MfaError em resposta HTTP.
"""

import hashlib
import secrets
from datetime import timedelta

from flask import current_app

from app.extensions import db, utcnow
from app.auth.models import Usuario
from app.mfa.models import MfaChallenge, MfaEvent, MfaRecoveryCode
from app.mfa.services import recovery as recovery_service
from app.mfa.services.email_otp import send_code
from app.mfa.services.totp import verify_code as totp_verify_code
from app.mfa.services.totp_cipher import decrypt_secret, TotpCipherError


CODE_LENGTH = 6
DEFAULT_TTL_MINUTES = 10
DEFAULT_MAX_ATTEMPTS = 5


class MfaError(Exception):
    """Erro de negocio no fluxo de desafio MFA."""


def _hash_code(code: str) -> str:
    """Hash SHA-256 do codigo, para armazenamento."""
    return hashlib.sha256(code.encode('ascii')).hexdigest()


def _generate_numeric_code(length: int = CODE_LENGTH) -> str:
    """Gera codigo numerico com `secrets`, sem dependencia de random."""
    return ''.join(secrets.choice('0123456789') for _ in range(length))


def _log_event(
    user_id,
    event_type: str,
    details: str = None,
    source_ip: str = None,
) -> None:
    """Registra um evento de auditoria MFA. Nao faz commit."""
    db.session.add(MfaEvent(
        user_id=user_id,
        event_type=event_type,
        details=details,
        source_ip=source_ip,
    ))


def _get_config_int(name: str, default: int) -> int:
    """Le um inteiro de current_app.config, com fallback."""
    try:
        value = current_app.config.get(name, default)
        return int(value) if value is not None else default
    except (TypeError, ValueError):
        return default


def _load_pending_challenge(challenge_id: str) -> MfaChallenge:
    """
    Carrega um desafio pendente e valida estado basico.

    Levanta MfaError se o desafio nao existir, ja tiver sido
    consumido, estiver expirado, ou tiver excedido o limite de
    tentativas. Nao incrementa `attempts`; essa responsabilidade
    fica com quem chama.
    """
    if not challenge_id:
        raise MfaError('Desafio invalido.')

    challenge = MfaChallenge.query.filter_by(
        challenge_id=challenge_id
    ).first()

    if not challenge:
        raise MfaError('Desafio nao encontrado.')

    if challenge.is_consumed():
        raise MfaError('Desafio ja foi utilizado.')

    if challenge.is_expired():
        raise MfaError('Desafio expirado.')

    max_attempts = _get_config_int(
        'MFA_CHALLENGE_MAX_ATTEMPTS', DEFAULT_MAX_ATTEMPTS
    )
    if challenge.attempts >= max_attempts:
        raise MfaError('Numero maximo de tentativas excedido.')

    return challenge


def create_challenge(
    usuario,
    source_ip: str = None,
    user_agent: str = None,
) -> MfaChallenge:
    """
    Cria um desafio de segundo fator para o usuario.

    O metodo e definido por `usuario.mfa_preferred_method`, com
    fallback para 'email' se estiver vazio.

    Faz commit e registra um MfaEvent de 'challenge_created'.
    Levanta MfaError se o metodo for invalido.
    """
    method = usuario.mfa_preferred_method or 'email'
    if method not in ('email', 'totp'):
        raise MfaError('Metodo de MFA invalido para esta conta.')

    ttl_minutes = _get_config_int('MFA_OTP_TTL_MINUTES', DEFAULT_TTL_MINUTES)

    challenge = MfaChallenge(
        user_id=usuario.id,
        challenge_id=secrets.token_urlsafe(32),
        method=method,
        expires_at=utcnow() + timedelta(minutes=ttl_minutes),
        source_ip=source_ip,
        user_agent=(user_agent or '')[:255] or None,
    )

    code = None
    if method == 'email':
        code = _generate_numeric_code()
        challenge.code_hash = _hash_code(code)

    db.session.add(challenge)
    _log_event(usuario.id, 'challenge_created', method, source_ip)
    db.session.commit()

    if method == 'email':
        send_code(usuario.email, code, ttl_minutes)

    return challenge


def verify_challenge(challenge_id: str, code: str) -> MfaChallenge:
    """
    Valida um desafio usando o codigo do metodo ativo.

    Levanta MfaError em caso de desafio inexistente, expirado, ja
    consumido, tentativas excedidas, ou codigo incorreto.

    Em falha de codigo, faz commit antes de levantar, para persistir
    o incremento de `attempts`. Isso garante que tentativas repetidas
    sejam contabilizadas.
    """
    challenge = _load_pending_challenge(challenge_id)
    challenge.attempts += 1
    valid = False

    if challenge.method == 'email':
        valid = _hash_code(code or '') == challenge.code_hash
    elif challenge.method == 'totp':
        usuario = db.session.get(Usuario, challenge.user_id)
        if usuario and usuario.totp_secret_encrypted:
            try:
                secret = decrypt_secret(usuario.totp_secret_encrypted)
                valid = totp_verify_code(secret, code or '')
            except TotpCipherError:
                valid = False

    if not valid:
        db.session.commit()
        raise MfaError('Codigo invalido.')

    challenge.consumed_at = utcnow()
    _log_event(
        challenge.user_id,
        'challenge_consumed',
        challenge.method,
        challenge.source_ip,
    )
    db.session.commit()

    return challenge


def verify_recovery_code_for_challenge(
    challenge_id: str,
    recovery_code: str,
) -> MfaChallenge:
    """
    Valida um desafio pendente usando um codigo de recuperacao.

    Fluxo:
    1. Carrega e valida estado do desafio.
    2. Busca os codigos de recuperacao nao usados do usuario.
    3. Compara o hash do codigo informado com cada um.
    4. Se bater, marca o codigo como usado e consome o desafio.

    Levanta MfaError em qualquer falha de negocio.

    Faz commit nas mudancas de estado. Em falha, incrementa
    `attempts` do desafio e faz commit antes de levantar, para
    contabilizar tentativas repetidas.
    """
    if not recovery_code:
        raise MfaError('Codigo de recuperacao e obrigatorio.')

    challenge = _load_pending_challenge(challenge_id)
    challenge.attempts += 1

    codigos = MfaRecoveryCode.query.filter_by(
        user_id=challenge.user_id,
        used_at=None,
    ).all()

    codigo_valido = None
    for item in codigos:
        if recovery_service.verify_code(recovery_code, item.code_hash):
            codigo_valido = item
            break

    if not codigo_valido:
        db.session.commit()
        raise MfaError('Codigo de recuperacao invalido.')

    codigo_valido.used_at = utcnow()
    challenge.consumed_at = utcnow()
    _log_event(
        challenge.user_id,
        'challenge_consumed',
        'recovery',
        challenge.source_ip,
    )
    db.session.commit()

    return challenge