"""
Rotas do modulo MFA.

Rotas implementadas:
- POST /challenges/<id>/verify: conclui login apos senha correta;
- GET  /status: estado do MFA da conta autenticada;
- POST /enable: inicia habilitacao do MFA;
- POST /confirm: confirma habilitacao e devolve codigos de recuperacao;
- POST /disable: desabilita MFA, exige senha e codigo valido;
- POST /recovery/use: usa codigo de recuperacao em um desafio pendente;
- POST /recovery/regenerate: gera novo conjunto de codigos de recuperacao;
- POST /google/link: vincula conta Google;
- DELETE /google/link: desvincula conta Google.

Convencao de payload: chaves em pt-BR, seguindo o contrato atual do
frontend. Identificadores internos em ingles.

As rotas de verificacao e de uso de codigo de recuperacao nao usam
@jwt_required(), porque o usuario ainda nao tem sessao: elas sao
justamente a etapa que emite o cookie. As demais exigem sessao.
"""

from flask import jsonify, make_response, request
from flask_jwt_extended import (
    create_access_token,
    get_jwt_identity,
    jwt_required,
    set_access_cookies,
)

from app.auth.models import Usuario
from app.extensions import db, limiter, utcnow
from app.mfa import mfa_bp
from app.mfa.models import MfaChallenge, MfaEvent, MfaRecoveryCode
from app.mfa.services import recovery as recovery_service
from app.mfa.services import totp as totp_service
from app.mfa.services.challenge import (
    MfaError,
    create_challenge,
    verify_challenge,
    verify_recovery_code_for_challenge,
)
from app.mfa.services.cleanup import clear_user_mfa
from app.mfa.services.google_oidc import GoogleOidcError, validate_id_token
from app.mfa.services.totp_cipher import (
    decrypt_secret,
    encrypt_secret,
    TotpCipherError,
)


def _json_body() -> dict:
    """Retorna o corpo JSON como dicionario, ou vazio se invalido."""
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def _get_current_user() -> Usuario | None:
    """
    Retorna o Usuario correspondente ao JWT atual.

    Retorna None se o usuario nao existir mais ou estiver sem permissao
    de autenticacao. O chamador deve tratar o None com 401.
    """
    identity = get_jwt_identity()
    if not identity:
        return None
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return None

    usuario = db.session.get(Usuario, user_id)
    if not usuario or not usuario.pode_autenticar():
        return None
    return usuario


def _usuario_publico(usuario) -> dict:
    """
    Serializa o usuario para a resposta de login concluido.

    Mantem o mesmo formato de `_usuario_publico` de auth.routes, para
    que o frontend trate a resposta de forma uniforme nos dois fluxos
    (login tradicional e login com segundo fator).
    """
    return {
        'id': usuario.id,
        'nome': usuario.nome,
        'email': usuario.email,
        'perfil': usuario.perfil.nome if usuario.perfil else None,
        'ativo': bool(usuario.ativo),
        'pode_login': bool(usuario.pode_login),
    }


def _emit_login_response(usuario, mensagem: str):
    """
    Reemite o cookie de acesso com o token_version atual do usuario.

    Usado pelas rotas que revogam tokens mas precisam manter a sessao
    atual, como /disable e /google/link DELETE.
    """
    perfil = usuario.perfil.nome if usuario.perfil else None
    token = create_access_token(
        identity=str(usuario.id),
        additional_claims={
            'perfil': perfil,
            'token_version': usuario.token_version or 1,
        },
    )
    response = make_response(jsonify({
        'mensagem': mensagem,
        'usuario': _usuario_publico(usuario),
    }), 200)
    set_access_cookies(response, token)
    return response


# =============================================================================
# VERIFICACAO DE DESAFIO (sem sessao)
# =============================================================================

@mfa_bp.route('/challenges/<string:challenge_id>/verify', methods=['POST'])
@limiter.limit("10 per minute")
def verify_mfa_challenge(challenge_id):
    """
    Verifica o codigo do segundo fator e conclui o login
    ---
    tags:
      - MFA
    summary: Conclui autenticacao iniciada por /api/auth/login ou /api/auth/google
    description: |
      Recebe o `challenge_id` emitido pelo login e o codigo informado
      pelo usuario. Valida o codigo contra o desafio pendente. Em caso
      de sucesso, emite o cookie de acesso. Caso contrario, retorna 400
      e incrementa o contador de tentativas do desafio.

      Limitada a 10 tentativas por minuto por IP, para conter forca
      bruta no codigo.
    consumes:
      - application/json
    parameters:
      - name: challenge_id
        in: path
        type: string
        required: true
        description: Identificador do desafio emitido no login
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [codigo]
          properties:
            codigo:
              type: string
              example: "123456"
    responses:
      200:
        description: Login concluido. Cookie de acesso definido.
      400:
        description: Codigo invalido ou desafio expirado.
      401:
        description: Desafio inexistente ou ja consumido.
      429:
        description: Limite de tentativas excedido.
    """
    payload = _json_body()
    codigo = payload.get('codigo') or ''

    if not codigo:
        return jsonify({'erro': 'Codigo e obrigatorio.'}), 400

    challenge = MfaChallenge.query.filter_by(
        challenge_id=challenge_id
    ).first()

    if not challenge:
        return jsonify({'erro': 'Desafio nao encontrado.'}), 401

    if challenge.is_consumed():
        return jsonify({'erro': 'Desafio ja foi utilizado.'}), 401

    if challenge.is_expired():
        return jsonify({'erro': 'Desafio expirado.'}), 400

    try:
        verify_challenge(challenge_id, codigo)
    except MfaError as exc:
        return jsonify({'erro': str(exc)}), 400

    usuario = db.session.get(Usuario, challenge.user_id)
    if not usuario or not usuario.pode_autenticar():
        return jsonify({'erro': 'Conta sem acesso.'}), 401

    perfil = usuario.perfil.nome if usuario.perfil else None
    token = create_access_token(
        identity=str(usuario.id),
        additional_claims={
            'perfil': perfil,
            'token_version': usuario.token_version or 1,
        },
    )

    response = make_response(jsonify({
        'usuario': _usuario_publico(usuario),
    }), 200)
    set_access_cookies(response, token)
    return response


# =============================================================================
# STATUS
# =============================================================================

@mfa_bp.route('/status', methods=['GET'])
@jwt_required()
def get_mfa_status():
    """
    Consulta o estado de MFA do usuario autenticado
    ---
    tags:
      - MFA
    summary: Retorna se o segundo fator esta habilitado e qual o metodo
    security:
      - Bearer: []
    responses:
      200:
        description: Estado de MFA
        schema:
          type: object
          properties:
            mfa_habilitado:
              type: boolean
              example: true
            metodo_preferido:
              type: string
              enum: [email, totp]
              nullable: true
            google_vinculado:
              type: boolean
              example: false
            codigos_recuperacao_restantes:
              type: integer
              example: 8
      401:
        description: Token ausente, invalido, ou conta sem acesso
    """
    usuario = _get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    remaining = MfaRecoveryCode.query.filter_by(
        user_id=usuario.id,
        used_at=None,
    ).count()

    return jsonify({
        'mfa_habilitado': bool(usuario.mfa_enabled),
        'metodo_preferido': usuario.mfa_preferred_method,
        'google_vinculado': bool(usuario.google_sub),
        'codigos_recuperacao_restantes': remaining,
    }), 200


# =============================================================================
# HABILITACAO
# =============================================================================

@mfa_bp.route('/enable', methods=['POST'])
@jwt_required()
@limiter.limit("5 per hour")
def enable_mfa():
    """
    Inicia a habilitacao do segundo fator
    ---
    tags:
      - MFA
    summary: Gera segredo TOTP ou envia codigo de confirmacao por e-mail
    security:
      - Bearer: []
    consumes:
      - application/json
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [method]
          properties:
            method:
              type: string
              enum: [email, totp]
    responses:
      200:
        description: |
          Para method=totp, retorna secret_base32, otpauth_url e
          qr_code_base64. Para method=email, retorna challenge_id.
      400:
        description: Metodo invalido
      401:
        description: Token ausente, invalido, ou conta sem acesso
      409:
        description: MFA ja habilitado para esta conta
      429:
        description: Limite de tentativas excedido
    """
    usuario = _get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    if not usuario.can_use_mfa():
        return jsonify({'erro': 'Conta sem permissao para habilitar MFA.'}), 400

    if usuario.mfa_enabled:
        return jsonify({'erro': 'MFA ja esta habilitado para esta conta.'}), 409

    payload = _json_body()
    method = (payload.get('method') or '').strip().lower()
    if method not in ('email', 'totp'):
        return jsonify({'erro': 'Metodo invalido. Use "email" ou "totp".'}), 400

    usuario.mfa_preferred_method = method
    db.session.commit()

    if method == 'email':
        challenge = create_challenge(
            usuario,
            source_ip=request.remote_addr,
            user_agent=request.headers.get('User-Agent'),
        )
        return jsonify({
            'mensagem': 'Codigo enviado por e-mail. Confirme para ativar.',
            'challenge_id': challenge.challenge_id,
            'method': 'email',
        }), 200

    secret = totp_service.generate_secret()
    usuario.totp_secret_encrypted = encrypt_secret(secret)
    db.session.commit()

    return jsonify({
        'mensagem': 'Escaneie o QR Code e confirme o codigo para ativar.',
        'method': 'totp',
        'secret_base32': secret,
        'otpauth_url': totp_service.build_otpauth_url(secret, usuario.email),
        'qr_code_base64': totp_service.build_qr_base64(secret, usuario.email),
    }), 200


@mfa_bp.route('/confirm', methods=['POST'])
@jwt_required()
@limiter.limit("10 per hour")
def confirm_mfa():
    """
    Confirma a habilitacao do segundo fator
    ---
    tags:
      - MFA
    summary: Valida o primeiro codigo e ativa o MFA, devolvendo codigos de recuperacao
    security:
      - Bearer: []
    consumes:
      - application/json
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [codigo]
          properties:
            codigo:
              type: string
    responses:
      200:
        description: MFA ativado. Retorna codigos de recuperacao.
      400:
        description: Codigo invalido, expirado, ou nenhum metodo iniciado
      401:
        description: Token ausente, invalido, ou conta sem acesso
      409:
        description: MFA ja esta habilitado
      429:
        description: Limite de tentativas excedido
    """
    usuario = _get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    if usuario.mfa_enabled:
        return jsonify({'erro': 'MFA ja esta habilitado.'}), 409

    method = usuario.mfa_preferred_method
    if method not in ('email', 'totp'):
        return jsonify({'erro': 'Nenhuma habilitacao de MFA em andamento.'}), 400

    payload = _json_body()
    code = (payload.get('codigo') or '').strip()
    if not code:
        return jsonify({'erro': 'Codigo e obrigatorio.'}), 400

    if method == 'email':
        challenge = MfaChallenge.query.filter_by(
            user_id=usuario.id,
            method='email',
            consumed_at=None,
        ).order_by(MfaChallenge.created_at.desc()).first()

        if not challenge:
            return jsonify({'erro': 'Nenhum codigo pendente encontrado.'}), 400

        try:
            verify_challenge(challenge.challenge_id, code)
        except MfaError as exc:
            return jsonify({'erro': str(exc)}), 400

    else:  # totp
        if not usuario.totp_secret_encrypted:
            return jsonify({'erro': 'Segredo TOTP nao encontrado.'}), 400

        try:
            secret = decrypt_secret(usuario.totp_secret_encrypted)
        except TotpCipherError:
            return jsonify({'erro': 'Falha ao ler segredo TOTP.'}), 500

        if not totp_service.verify_code(secret, code):
            return jsonify({'erro': 'Codigo invalido.'}), 400

    usuario.mfa_enabled = True
    usuario.mfa_enabled_at = utcnow()

    codigos = recovery_service.generate_set()
    for _, hashed in codigos:
        db.session.add(MfaRecoveryCode(
            user_id=usuario.id,
            code_hash=hashed,
        ))

    db.session.commit()

    return jsonify({
        'mensagem': 'MFA ativado com sucesso.',
        'metodo': method,
        'codigos_recuperacao': [c for c, _ in codigos],
    }), 200


# =============================================================================
# DESABILITACAO
# =============================================================================

@mfa_bp.route('/disable', methods=['POST'])
@jwt_required()
@limiter.limit("5 per hour")
def disable_mfa():
    """
    Desabilita o segundo fator
    ---
    tags:
      - MFA
    summary: Remove o MFA apos confirmar senha e codigo atual
    description: |
      Exige a senha atual e um codigo valido do MFA ativo (TOTP, codigo
      por e-mail ou codigo de recuperacao). Em caso de sucesso, remove
      todos os desafios pendentes, todos os codigos de recuperacao, zera
      os campos de MFA do usuario e revoga todas as sessoes anteriores.
      Um novo cookie e emitido para manter a sessao atual.

      Limitada a 5 tentativas por hora por IP.
    security:
      - Bearer: []
    consumes:
      - application/json
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [senha, codigo]
          properties:
            senha:
              type: string
              format: password
            codigo:
              type: string
    responses:
      200:
        description: MFA desabilitado.
      400:
        description: Senha ou codigo invalido.
      401:
        description: Token ausente, invalido, ou conta sem acesso.
      409:
        description: MFA ja esta desabilitado.
      429:
        description: Limite de tentativas excedido.
    """
    usuario = _get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    if not usuario.mfa_enabled:
        return jsonify({'erro': 'MFA ja esta desabilitado.'}), 409

    payload = _json_body()
    senha = payload.get('senha') or ''
    codigo = (payload.get('codigo') or '').strip()

    if not senha or not codigo:
        return jsonify({'erro': 'Senha e codigo sao obrigatorios.'}), 400

    if not usuario.verificar_senha(senha):
        return jsonify({'erro': 'Senha atual incorreta.'}), 400

    validado = False

    # Tenta validar como codigo do metodo ativo
    method = usuario.mfa_preferred_method
    if method == 'totp' and usuario.totp_secret_encrypted:
        try:
            secret = decrypt_secret(usuario.totp_secret_encrypted)
            validado = totp_service.verify_code(secret, codigo)
        except TotpCipherError:
            validado = False
    elif method == 'email':
        challenge = MfaChallenge.query.filter_by(
            user_id=usuario.id,
            method='email',
            consumed_at=None,
        ).order_by(MfaChallenge.created_at.desc()).first()
        if challenge:
            import hashlib
            hash_informado = hashlib.sha256(codigo.encode('ascii')).hexdigest()
            if hash_informado == challenge.code_hash:
                challenge.consumed_at = utcnow()
                validado = True

    # Se nao validou pelo metodo ativo, tenta como codigo de recuperacao
    if not validado:
        codigos = MfaRecoveryCode.query.filter_by(
            user_id=usuario.id,
            used_at=None,
        ).all()
        for item in codigos:
            if recovery_service.verify_code(codigo, item.code_hash):
                item.used_at = utcnow()
                validado = True
                break

    if not validado:
        db.session.commit()
        return jsonify({'erro': 'Codigo invalido.'}), 400

    # Limpa MFA e revoga tokens anteriores
    clear_user_mfa(usuario)
    usuario.revogar_tokens()
    db.session.add(MfaEvent(
        user_id=usuario.id,
        event_type='mfa_disabled',
        source_ip=request.remote_addr,
    ))
    db.session.commit()

    return _emit_login_response(usuario, 'MFA desabilitado com sucesso.')


# =============================================================================
# RECUPERACAO
# =============================================================================

@mfa_bp.route('/recovery/use', methods=['POST'])
@limiter.limit("10 per minute")
def use_recovery_code():
    """
    Usa um codigo de recuperacao para concluir um login com MFA
    ---
    tags:
      - MFA
    summary: Consome um codigo de recuperacao e conclui o login
    description: |
      Usado quando o usuario nao tem acesso ao segundo fator. Recebe o
      `challenge_id` emitido pelo login e um codigo de recuperacao.
      Se o codigo for valido e nao tiver sido usado, consome o desafio,
      marca o codigo como usado e emite o cookie de acesso.

      Limitada a 10 tentativas por minuto por IP.
    consumes:
      - application/json
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [challenge_id, codigo]
          properties:
            challenge_id:
              type: string
            codigo:
              type: string
              example: "A1B2-C3D4-E5F6"
    responses:
      200:
        description: Login concluido. Cookie de acesso definido.
      400:
        description: Codigo invalido, desafio expirado, ou tentativas excedidas.
      401:
        description: Desafio inexistente ou ja consumido.
      429:
        description: Limite de tentativas excedido.
    """
    payload = _json_body()
    challenge_id = (payload.get('challenge_id') or '').strip()
    codigo = (payload.get('codigo') or '').strip()

    if not challenge_id or not codigo:
        return jsonify({'erro': 'challenge_id e codigo sao obrigatorios.'}), 400

    challenge = MfaChallenge.query.filter_by(
        challenge_id=challenge_id
    ).first()

    if not challenge:
        return jsonify({'erro': 'Desafio nao encontrado.'}), 401

    if challenge.is_consumed():
        return jsonify({'erro': 'Desafio ja foi utilizado.'}), 401

    if challenge.is_expired():
        return jsonify({'erro': 'Desafio expirado.'}), 400

    try:
        verify_recovery_code_for_challenge(challenge_id, codigo)
    except MfaError as exc:
        return jsonify({'erro': str(exc)}), 400

    usuario = db.session.get(Usuario, challenge.user_id)
    if not usuario or not usuario.pode_autenticar():
        return jsonify({'erro': 'Conta sem acesso.'}), 401

    perfil = usuario.perfil.nome if usuario.perfil else None
    token = create_access_token(
        identity=str(usuario.id),
        additional_claims={
            'perfil': perfil,
            'token_version': usuario.token_version or 1,
        },
    )

    response = make_response(jsonify({
        'usuario': _usuario_publico(usuario),
    }), 200)
    set_access_cookies(response, token)
    return response


@mfa_bp.route('/recovery/regenerate', methods=['POST'])
@jwt_required()
@limiter.limit("3 per hour")
def regenerate_recovery_codes():
    """
    Gera um novo conjunto de codigos de recuperacao
    ---
    tags:
      - MFA
    summary: Invalida codigos antigos e devolve um novo conjunto (uso unico)
    description: |
      Exige senha atual. Remove todos os codigos de recuperacao do
      usuario (usados ou nao) e gera 10 novos. Os codigos em claro so
      aparecem nesta resposta; o servidor guarda apenas o hash.

      Limitada a 3 tentativas por hora por IP.
    security:
      - Bearer: []
    consumes:
      - application/json
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [senha]
          properties:
            senha:
              type: string
              format: password
    responses:
      200:
        description: Novos codigos gerados.
      400:
        description: Senha invalida.
      401:
        description: Token ausente, invalido, ou conta sem acesso.
      409:
        description: MFA nao esta habilitado para esta conta.
      429:
        description: Limite de tentativas excedido.
    """
    usuario = _get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    if not usuario.mfa_enabled:
        return jsonify({'erro': 'MFA nao esta habilitado.'}), 409

    payload = _json_body()
    senha = payload.get('senha') or ''

    if not senha:
        return jsonify({'erro': 'Senha e obrigatoria.'}), 400

    if not usuario.verificar_senha(senha):
        return jsonify({'erro': 'Senha atual incorreta.'}), 400

    # Remove todos os codigos antigos
    MfaRecoveryCode.query.filter_by(user_id=usuario.id).delete()

    # Gera novo conjunto
    codigos = recovery_service.generate_set()
    for _, hashed in codigos:
        db.session.add(MfaRecoveryCode(
            user_id=usuario.id,
            code_hash=hashed,
        ))

    db.session.add(MfaEvent(
        user_id=usuario.id,
        event_type='recovery_regenerated',
        source_ip=request.remote_addr,
    ))
    db.session.commit()

    return jsonify({
        'mensagem': 'Novos codigos de recuperacao gerados.',
        'codigos_recuperacao': [c for c, _ in codigos],
    }), 200


# =============================================================================
# GOOGLE
# =============================================================================

@mfa_bp.route('/google/link', methods=['POST'])
@jwt_required()
@limiter.limit("5 per hour")
def link_google_account():
    """
    Vincula a conta Google ao usuario autenticado
    ---
    tags:
      - MFA
    summary: Associa google_sub ao usuario atual
    description: |
      Recebe o `id_token` emitido pelo Google Identity Services no
      frontend. Valida assinatura, audiencia e `email_verified`. Se o
      `sub` do token ja estiver vinculado a outro usuario, retorna 409.
      Caso contrario, persiste `google_sub` e `google_email`.

      Limitada a 5 tentativas por hora por IP.
    security:
      - Bearer: []
    consumes:
      - application/json
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [id_token]
          properties:
            id_token:
              type: string
    responses:
      200:
        description: Conta Google vinculada.
      400:
        description: id_token invalido.
      401:
        description: Token ausente, invalido, ou conta sem acesso.
      409:
        description: Este google_sub ja esta vinculado a outro usuario.
      429:
        description: Limite de tentativas excedido.
    """
    usuario = _get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    payload = _json_body()
    id_token = (payload.get('id_token') or '').strip()
    if not id_token:
        return jsonify({'erro': 'id_token e obrigatorio.'}), 400

    try:
        claims = validate_id_token(id_token)
    except GoogleOidcError:
        return jsonify({'erro': 'id_token invalido.'}), 400

    sub = claims.get('sub')
    email_google = claims.get('email')

    existente = Usuario.query.filter_by(google_sub=sub).first()
    if existente and existente.id != usuario.id:
        return jsonify({
            'erro': 'Este google_sub ja esta vinculado a outro usuario.'
        }), 409

    usuario.google_sub = sub
    usuario.google_email = email_google
    db.session.add(MfaEvent(
        user_id=usuario.id,
        event_type='google_linked',
        details=email_google,
        source_ip=request.remote_addr,
    ))
    db.session.commit()

    return jsonify({
        'mensagem': 'Conta Google vinculada com sucesso.',
        'google_email': email_google,
    }), 200


@mfa_bp.route('/google/link', methods=['DELETE'])
@jwt_required()
@limiter.limit("5 per hour")
def unlink_google_account():
    """
    Remove o vinculo com a conta Google
    ---
    tags:
      - MFA
    summary: Remove google_sub do usuario atual
    description: |
      Exige senha atual. Remove `google_sub` e `google_email` do usuario.
      O MFA, se habilitado, permanece inalterado.

      Limitada a 5 tentativas por hora por IP.
    security:
      - Bearer: []
    consumes:
      - application/json
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [senha]
          properties:
            senha:
              type: string
              format: password
    responses:
      200:
        description: Vinculo removido.
      400:
        description: Senha invalida.
      401:
        description: Token ausente, invalido, ou conta sem acesso.
      409:
        description: Nao ha vinculo com Google para remover.
      429:
        description: Limite de tentativas excedido.
    """
    usuario = _get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    if not usuario.google_sub:
        return jsonify({'erro': 'Nao ha vinculo com Google.'}), 409

    payload = _json_body()
    senha = payload.get('senha') or ''

    if not senha:
        return jsonify({'erro': 'Senha e obrigatoria.'}), 400

    if not usuario.verificar_senha(senha):
        return jsonify({'erro': 'Senha atual incorreta.'}), 400

    email_removido = usuario.google_email
    usuario.google_sub = None
    usuario.google_email = None
    db.session.add(MfaEvent(
        user_id=usuario.id,
        event_type='google_unlinked',
        details=email_removido,
        source_ip=request.remote_addr,
    ))
    db.session.commit()

    return jsonify({
        'mensagem': 'Vinculo com Google removido.',
    }), 200