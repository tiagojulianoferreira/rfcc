"""
Rotas de autoatendimento da conta.

Todas as rotas exigem @jwt_required() e operam exclusivamente sobre o
usuario autenticado. Nenhuma rota aceita `user_id` no path, para evitar
que um usuario edite a conta de outro por engano ou ma-fe.

Convencao de payload: chaves em pt-BR, seguindo o contrato atual do
frontend. Identificadores internos em ingles.

Regra geral: as rotas sao finas. Validam payload, chamam o servico
correspondente e traduzem excecoes de negocio em respostas HTTP. Nada
de logica de negocio aqui dentro.

Rotas que revogam tokens (troca de senha e confirmacao de e-mail)
reemitem o cookie de acesso com o novo `token_version`, para que a
sessao atual do usuario continue valida. As demais sessoes caem.

Rate limiting:
- POST /password: 5 por minuto (evita forca bruta em senha)
- POST /email/change-request: 3 por hora (evita spam de e-mails)
- POST /email/confirm: 10 por hora (evita forca bruta em codigos)

O decorador @limiter.limit e aplicado depois de @jwt_required para que
apenas requisicoes autenticadas contem para o limite. Isso evita que
um atacante sem sessao esgote o limite de um usuario legitimo.
"""

from flask import jsonify, make_response
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    set_access_cookies,
)

from app.account import account_bp
from app.account.utils import get_current_user, json_body
from app.account.services.password import (
    change_password,
    InvalidCurrentPassword,
    InvalidNewPassword,
)
from app.account.services.profile import (
    update_profile,
    ProfileUpdateError,
)
from app.account.services.email_change import (
    request_email_change,
    confirm_email_change,
    EmailChangeError,
)
from app.extensions import limiter


def _serialize_account(usuario) -> dict:
    """
    Serializa o usuario para a resposta de conta.

    Reaproveita o formato de _usuario_publico (auth.routes) e acrescenta
    os campos de seguranca. Chaves em pt-BR, conforme contrato vigente.
    """
    return {
        'id': usuario.id,
        'nome': usuario.nome,
        'email': usuario.email,
        'perfil': usuario.perfil.nome if usuario.perfil else None,
        'ativo': bool(usuario.ativo),
        'pode_login': bool(usuario.pode_login),
        'mfa_habilitado': bool(usuario.mfa_enabled),
        'metodo_mfa_preferido': usuario.mfa_preferred_method,
        'google_vinculado': bool(usuario.google_sub),
    }


def _emit_login_response(usuario, mensagem: str):
    """
    Reemite o cookie de acesso com o `token_version` atual do usuario.

    Usado pelas rotas que revogam tokens (troca de senha, confirmacao de
    e-mail). Sem isso, o usuario que acabou de trocar a senha ou o
    e-mail seria deslogado da propria sessao.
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
        'usuario': _serialize_account(usuario),
    }), 200)
    set_access_cookies(response, token)
    return response


# =============================================================================
# PERFIL
# =============================================================================

@account_bp.route('/profile', methods=['GET'])
@jwt_required()
def get_own_profile():
    """
    Retorna o perfil do usuario autenticado
    ---
    tags:
      - Conta
    summary: Dados cadastrais e estado de seguranca da propria conta
    security:
      - Bearer: []
    responses:
      200:
        description: Perfil retornado
        schema:
          type: object
          properties:
            usuario:
              type: object
              properties:
                id: {type: integer, example: 5}
                nome: {type: string, example: "Ana Souza"}
                email: {type: string, example: "ana@liga.com"}
                perfil: {type: string, nullable: true, example: "Atendente"}
                ativo: {type: boolean, example: true}
                pode_login: {type: boolean, example: true}
                mfa_habilitado: {type: boolean, example: false}
                metodo_mfa_preferido: {type: string, nullable: true}
                google_vinculado: {type: boolean, example: false}
      401:
        description: Token ausente, invalido, ou conta sem acesso
    """
    usuario = get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    return jsonify({'usuario': _serialize_account(usuario)}), 200


@account_bp.route('/profile', methods=['PATCH'])
@jwt_required()
def update_own_profile():
    """
    Atualiza dados cadastrais do proprio usuario
    ---
    tags:
      - Conta
    summary: Permite alterar apenas o nome. Outros campos sao rejeitados.
    description: |
      Nesta fase, apenas o campo `nome` e autoeditavel. Campos como
      `perfil`, `ativo` e `pode_login` sao decisao administrativa da
      Coordenadora e nao podem ser alterados pelo proprio usuario.
      Enviar qualquer um desses campos resulta em erro 400.
    security:
      - Bearer: []
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          properties:
            nome:
              type: string
              example: "Ana Souza Silva"
    responses:
      200:
        description: Perfil atualizado
        schema:
          type: object
          properties:
            mensagem: {type: string}
            usuario: {type: object}
      400:
        description: Campo nao editavel ou payload invalido
      401:
        description: Token ausente, invalido, ou conta sem acesso
    """
    usuario = get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    payload = json_body()
    try:
        update_profile(usuario, payload)
    except ProfileUpdateError as exc:
        return jsonify({'erro': str(exc)}), 400

    return jsonify({
        'mensagem': 'Perfil atualizado com sucesso.',
        'usuario': _serialize_account(usuario),
    }), 200


# =============================================================================
# SENHA
# =============================================================================

@account_bp.route('/password', methods=['POST'])
@jwt_required()
@limiter.limit("5 per minute")
def change_own_password():
    """
    Troca a senha do usuario autenticado
    ---
    tags:
      - Conta
    summary: Exige senha atual e revoga todas as outras sessoes
    description: |
      Apos a troca, todas as sessoes anteriores sao invalidadas via
      incremento de `token_version`. Um novo cookie de acesso e emitido
      para que o usuario permaneca logado nesta sessao.
      Limitada a 5 tentativas por minuto por IP.
    security:
      - Bearer: []
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [senha_atual, nova_senha]
          properties:
            senha_atual:
              type: string
              format: password
            nova_senha:
              type: string
              format: password
              example: "nova_senha_123"
    responses:
      200:
        description: Senha alterada. Novo cookie emitido.
        schema:
          type: object
          properties:
            mensagem: {type: string}
            usuario: {type: object}
      400:
        description: Senha atual incorreta ou nova senha invalida
      401:
        description: Token ausente, invalido, ou conta sem acesso
      429:
        description: Limite de tentativas excedido
    """
    usuario = get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    payload = json_body()
    current = payload.get('senha_atual') or ''
    new = payload.get('nova_senha') or ''

    try:
        change_password(usuario, current, new)
    except InvalidCurrentPassword:
        return jsonify({'erro': 'Senha atual incorreta.'}), 400
    except InvalidNewPassword as exc:
        return jsonify({'erro': str(exc) or 'Nova senha invalida.'}), 400

    return _emit_login_response(usuario, 'Senha alterada com sucesso.')


# =============================================================================
# E-MAIL
# =============================================================================

@account_bp.route('/email/change-request', methods=['POST'])
@jwt_required()
@limiter.limit("3 per hour")
def request_own_email_change():
    """
    Solicita a troca de e-mail da conta
    ---
    tags:
      - Conta
    summary: Envia codigos de confirmacao para o e-mail atual e o novo
    description: |
      Dois codigos sao gerados: um enviado ao e-mail atual e outro ao
      novo. A troca so se conclui com a confirmacao de ambos, o que
      impede sequestro de conta em caso de sessao comprometida.
      Limitada a 3 solicitacoes por hora por IP, para evitar spam
      de e-mails.
    security:
      - Bearer: []
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [novo_email, senha]
          properties:
            novo_email:
              type: string
              format: email
              example: "novo@liga.com"
            senha:
              type: string
              format: password
    responses:
      200:
        description: Codigos enviados. Retorna change_id.
        schema:
          type: object
          properties:
            mensagem: {type: string}
            change_id: {type: string}
      400:
        description: Senha incorreta, e-mail invalido, ou e-mail em uso
      401:
        description: Token ausente, invalido, ou conta sem acesso
      429:
        description: Limite de solicitacoes excedido
    """
    usuario = get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    payload = json_body()
    new_email = payload.get('novo_email') or ''
    password = payload.get('senha') or ''

    try:
        request = request_email_change(usuario, new_email, password)
    except EmailChangeError as exc:
        return jsonify({'erro': str(exc)}), 400

    return jsonify({
        'mensagem': 'Codigos enviados. Confirme nos dois e-mails.',
        'change_id': request.change_id,
    }), 200


@account_bp.route('/email/confirm', methods=['POST'])
@jwt_required()
@limiter.limit("10 per hour")
def confirm_own_email_change():
    """
    Confirma a troca de e-mail
    ---
    tags:
      - Conta
    summary: Valida codigos enviados ao e-mail atual e ao novo
    description: |
      Apos a confirmacao, todas as sessoes sao revogadas via incremento
      de `token_version`, e um novo cookie e emitido para o usuario
      permanecer logado nesta sessao.
      Limitada a 10 tentativas por hora por IP, para evitar forca bruta
      nos codigos.
    security:
      - Bearer: []
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [change_id, codigo_atual, codigo_novo]
          properties:
            change_id:
              type: string
            codigo_atual:
              type: string
              example: "123456"
            codigo_novo:
              type: string
              example: "654321"
    responses:
      200:
        description: E-mail alterado. Novo cookie emitido.
        schema:
          type: object
          properties:
            mensagem: {type: string}
            usuario: {type: object}
      400:
        description: Codigo invalido, expirado, ou tentativas excedidas
      401:
        description: Token ausente, invalido, ou conta sem acesso
      429:
        description: Limite de tentativas excedido
    """
    usuario = get_current_user()
    if not usuario:
        return jsonify({'erro': 'Sessao invalida ou conta sem acesso.'}), 401

    payload = json_body()
    change_id = payload.get('change_id') or ''
    current_code = payload.get('codigo_atual') or ''
    new_code = payload.get('codigo_novo') or ''

    try:
        confirm_email_change(usuario, change_id, current_code, new_code)
    except EmailChangeError as exc:
        return jsonify({'erro': str(exc)}), 400

    return _emit_login_response(usuario, 'E-mail alterado com sucesso.')