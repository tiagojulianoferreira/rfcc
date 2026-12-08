"""
Servico de troca de e-mail do proprio usuario.

Fluxo:
1. Usuario autenticado informa novo e-mail e senha atual.
2. Servico valida senha, formato e unicidade; cria EmailChangeRequest.
3. Dois codigos numericos sao gerados: um para o e-mail atual, outro
   para o novo. Cada codigo e enviado ao respectivo endereco.
4. Usuario confirma informando change_id e os dois codigos.
5. Servico valida ambos, atualiza `usuarios.email`, revoga sessoes.

Codigos expiram em 15 minutos. Apos 5 tentativas invalidas, a
solicitacao fica bloqueada mesmo que os codigos corretos sejam
informados depois.

Este servico faz commit e levanta EmailChangeError em qualquer falha
de negocio. A rota que o chama traduz a excecao em resposta HTTP.

O horario e obtido via `utcnow()` de `app.extensions`, que substitui
`datetime.utcnow()` (deprecado no Python 3.12) mantendo o retorno
naive em UTC.
"""

import hashlib
import secrets
from datetime import timedelta

from app.extensions import db, utcnow
from app.account.models import EmailChangeRequest
from app.mfa.services.email_otp import send_code


CODE_TTL_MINUTES = 15
MAX_ATTEMPTS = 5
CODE_LENGTH = 6


class EmailChangeError(Exception):
    """Erro de negocio no fluxo de troca de e-mail."""


def _generate_code() -> str:
    """Gera codigo numerico de 6 digitos."""
    return ''.join(secrets.choice('0123456789') for _ in range(CODE_LENGTH))


def _hash_code(code: str) -> str:
    """
    Hash SHA-256 do codigo, normalizado.

    O codigo em claro so existe no e-mail enviado e na memoria durante
    a requisicao. No banco, apenas o hash.
    """
    return hashlib.sha256(code.encode('ascii')).hexdigest()


def request_email_change(usuario, new_email: str, current_password: str) -> EmailChangeRequest:
    """
    Cria uma solicitacao de troca de e-mail e envia os codigos.

    Levanta EmailChangeError em caso de senha incorreta, e-mail invalido,
    e-mail igual ao atual, ou e-mail ja em uso por outro usuario.

    Faz commit da solicitacao antes de enviar os codigos, para que o
    usuario possa confirmar mesmo se o envio falhar temporariamente
    (o reenvio sera tratado em etapa futura, se necessario).
    """
    from app.auth.models import Usuario

    if not usuario.verificar_senha(current_password):
        raise EmailChangeError('Senha atual incorreta.')

    normalized = (new_email or '').strip().lower()
    if not normalized or '@' not in normalized:
        raise EmailChangeError('E-mail invalido.')

    if normalized == usuario.email:
        raise EmailChangeError('O novo e-mail deve ser diferente do atual.')

    existing = Usuario.query.filter_by(email=normalized).first()
    if existing and existing.id != usuario.id:
        raise EmailChangeError('Este e-mail ja esta em uso.')

    current_code = _generate_code()
    new_code = _generate_code()

    request = EmailChangeRequest(
        user_id=usuario.id,
        change_id=secrets.token_urlsafe(32),
        new_email=normalized,
        current_code_hash=_hash_code(current_code),
        new_code_hash=_hash_code(new_code),
        expires_at=utcnow() + timedelta(minutes=CODE_TTL_MINUTES),
    )
    db.session.add(request)
    db.session.commit()

    send_code(usuario.email, current_code, CODE_TTL_MINUTES)
    send_code(normalized, new_code, CODE_TTL_MINUTES)

    return request


def confirm_email_change(
    usuario,
    change_id: str,
    current_code: str,
    new_code: str,
) -> EmailChangeRequest:
    """
    Confirma a troca de e-mail.

    Valida existencia, expiracao, tentativas e hashes dos dois codigos.
    Em caso de sucesso, atualiza `usuarios.email`, marca `confirmed_at`
    e revoga todas as sessoes do usuario.

    Levanta EmailChangeError em qualquer falha de validacao. Em caso de
    codigo incorreto, persiste o incremento de `attempts` antes de
    levantar, para que tentativas repetidas sejam contabilizadas.
    """
    if not change_id:
        raise EmailChangeError('Solicitacao invalida.')

    request = EmailChangeRequest.query.filter_by(
        change_id=change_id,
        user_id=usuario.id,
    ).first()

    if not request:
        raise EmailChangeError('Solicitacao nao encontrada.')

    if request.is_confirmed():
        raise EmailChangeError('Solicitacao ja foi confirmada.')

    if request.is_expired():
        raise EmailChangeError('Solicitacao expirada.')

    if request.attempts >= MAX_ATTEMPTS:
        raise EmailChangeError('Numero maximo de tentativas excedido.')

    request.attempts += 1

    if _hash_code(current_code or '') != request.current_code_hash:
        db.session.commit()
        raise EmailChangeError('Codigo do e-mail atual incorreto.')

    if _hash_code(new_code or '') != request.new_code_hash:
        db.session.commit()
        raise EmailChangeError('Codigo do novo e-mail incorreto.')

    usuario.email = request.new_email
    request.confirmed_at = utcnow()
    usuario.revogar_tokens()
    db.session.commit()

    return request