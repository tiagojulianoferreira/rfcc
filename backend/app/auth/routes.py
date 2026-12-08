"""
Rotas de autenticação e administração de contas da RFCC.

O campo ``ativo`` representa a situação do cadastro. O campo
``pode_login`` representa exclusivamente a permissão para autenticar.
A liberação ou revogação de login é uma operação administrativa da
Coordenadora e não altera o perfil profissional da pessoa.

A rota ``/login`` desvia para o fluxo de segundo fator quando a conta
tem MFA habilitado. A emissão do cookie só acontece após a verificação
do código em ``POST /api/mfa/challenges/<challenge_id>/verify``.

O acesso a registros individuais usa `db.session.get(Model, id)`, a
forma moderna de consulta por chave primária a partir do SQLAlchemy
2.0, substituindo `Model.query.get(id)`.
"""

import secrets
from typing import Optional, List, Dict, Any
from datetime import datetime

from flask import jsonify, request, make_response
from flask_jwt_extended import create_access_token, get_jwt_identity, jwt_required, set_access_cookies, unset_jwt_cookies

from app.auth import auth_bp
from app.auth.models import Perfil, Usuario, Profissional, CategoriaProfissional, RegistroProfissional
from app.extensions import db
from app.utils.decoradores import requer_perfil_db


# ============================================================================
# CONSTANTES DE PERFIL E ACESSO
# ============================================================================

PERFIS_ACESSO_INICIAIS = {'Coordenadora', 'Enfermeira', 'Atendente', 'Profissional'}
PERFIS_ADMIN = ['Coordenadora', 'Enfermeira']


def _json_body():
    """Retorna JSON objeto ou dicionário vazio, sem expor erro técnico."""
    dados = request.get_json(silent=True)
    return dados if isinstance(dados, dict) else {}


def _usuario_publico(usuario: Usuario) -> dict:
    """Serializa usuário para resposta JSON."""
    return {
        'id': usuario.id,
        'nome': usuario.nome,
        'email': usuario.email,
        'perfil': usuario.perfil.nome if usuario.perfil else None,
        'ativo': bool(usuario.ativo),
        'pode_login': bool(usuario.pode_login),
    }


def _serializar_profissional(usuario: Usuario) -> dict:
    """Serializa profissional completo com todos os dados."""
    profissional = usuario.profissional
    
    return {
        'id': usuario.id,
        'nome': usuario.nome,
        'email': usuario.email,
        'ativo': bool(usuario.ativo),
        'pode_login': bool(usuario.pode_login),
        'perfil': usuario.perfil.nome if usuario.perfil else None,
        'profissional': {
            'id': profissional.id if profissional else None,
            'categoria': {
                'id': profissional.categoria.id,
                'codigo': profissional.categoria.codigo,
                'nome': profissional.categoria.nome,
                'exige_registro': profissional.categoria.exige_registro
            } if profissional and profissional.categoria else None,
            'telefone': profissional.telefone_profissional if profissional else None,
            'observacoes': profissional.observacoes if profissional else None,
            'registros': [
                {
                    'id': r.id,
                    'conselho': r.conselho,
                    'numero': r.numero,
                    'uf': r.uf,
                    'situacao': r.situacao,
                    'principal': r.principal
                }
                for r in (profissional.registros if profissional else [])
            ] if profissional else []
        } if profissional else None,
        'especialidades': [
            {'id': esp.id, 'nome': esp.nome}
            for esp in usuario.especialidades_vinculadas
            if getattr(esp, 'ativo', True)
        ] if hasattr(usuario, 'especialidades_vinculadas') else []
    }


# =============================================================================
# ENDPOINTS: CATEGORIAS PROFISSIONAIS
# =============================================================================

@auth_bp.route('/categorias-profissionais', methods=['GET'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def listar_categorias_profissionais():
    """
    Lista categorias profissionais ativas
    ---
    tags:
      - Profissionais
    summary: Retorna categorias de atuação profissional
    security:
      - Bearer: []
    parameters:
      - name: incluir_inativos
        in: query
        type: boolean
        required: false
        description: Inclui categorias inativas (apenas para administração)
    responses:
      200:
        description: Lista de categorias
      401:
        description: Não autorizado
      403:
        description: Apenas coordenadora pode acessar
    """
    try:
        incluir_inativos = request.args.get('incluir_inativos', 'false').lower() == 'true'
        
        query = CategoriaProfissional.query
        if not incluir_inativos:
            query = query.filter_by(ativo=True)
        
        categorias = query.order_by(CategoriaProfissional.codigo.asc()).all()
        
        return jsonify([{
            'id': c.id,
            'codigo': c.codigo,
            'nome': c.nome,
            'conselho_padrao': c.conselho_padrao,
            'exige_registro': c.exige_registro,
            'ativo': c.ativo
        } for c in categorias]), 200
    except Exception as e:
        return jsonify({'erro': 'Erro ao listar categorias.', 'detalhes': str(e)}), 500


# =============================================================================
# ENDPOINTS: GESTÃO DE PROFISSIONAIS
# =============================================================================

@auth_bp.route('/profissionais', methods=['GET'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def listar_profissionais():
    """
    Lista todos os profissionais cadastrados
    ---
    tags:
      - Profissionais
    summary: Retorna lista de profissionais com todos os dados
    security:
      - Bearer: []
    parameters:
      - name: incluir_inativos
        in: query
        type: boolean
        required: false
        description: Inclui profissionais inativas no resultado
      - name: categoria_id
        in: query
        type: integer
        required: false
        description: Filtra por categoria profissional
    responses:
      200:
        description: Lista de profissionais
      401:
        description: Não autorizado
      403:
        description: Apenas coordenadora pode acessar
    """
    try:
        incluir_inativos = request.args.get('incluir_inativos', 'false').lower() == 'true'
        categoria_id = request.args.get('categoria_id', type=int)
        
        query = Usuario.query.join(Profissional, Usuario.id == Profissional.usuario_id)
        
        if not incluir_inativos:
            query = query.filter(Usuario.ativo.is_(True))
        
        if categoria_id:
            query = query.filter(Profissional.categoria_id == categoria_id)
        
        usuarios = query.order_by(Usuario.nome.asc()).all()
        
        return jsonify([_serializar_profissional(u) for u in usuarios]), 200
    except Exception as e:
        return jsonify({'erro': 'Erro ao listar profissionais.', 'detalhes': str(e)}), 500


@auth_bp.route('/profissionais', methods=['POST'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def criar_profissional():
    """
    Cadastra um novo profissional de saúde
    ---
    tags:
      - Profissionais
    summary: Cria ficha profissional sem login ou conta operacional
    security:
      - Bearer: []
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - nome
            - email
            - categoria_id
          properties:
            nome:
              type: string
              example: "Dra. Maria Silva"
            email:
              type: string
              format: email
              example: "maria.silva@clinica.com"
            categoria_id:
              type: integer
              example: 1
            telefone:
              type: string
              example: "48999998888"
            observacoes:
              type: string
              example: "Especialista em mastologia"
            pode_login:
              type: boolean
              default: false
              description: "Se true, cria conta com acesso ao sistema"
            ativo:
              type: boolean
              default: true
            registro:
              type: object
              properties:
                conselho:
                  type: string
                  example: "CRM"
                numero:
                  type: string
                  example: "12345"
                uf:
                  type: string
                  example: "SC"
    responses:
      201:
        description: Profissional criado com sucesso
      400:
        description: Dados inválidos ou e-mail duplicado
      404:
        description: Categoria não encontrada
      409:
        description: E-mail já cadastrado
    """
    dados = _json_body()
    
    nome = (dados.get('nome') or '').strip()
    email = (dados.get('email') or '').strip().lower()
    categoria_id = dados.get('categoria_id')
    telefone = (dados.get('telefone') or '').strip()
    observacoes = (dados.get('observacoes') or '').strip()
    pode_login = bool(dados.get('pode_login', False))
    ativo = bool(dados.get('ativo', True))
    
    if not nome or not email:
        return jsonify({'erro': 'Nome e e-mail são obrigatórios.'}), 400
    
    if not categoria_id:
        return jsonify({'erro': 'Categoria profissional é obrigatória.'}), 400
    
    if Usuario.query.filter_by(email=email).first():
        return jsonify({'erro': 'Este e-mail já está cadastrado.'}), 409
    
    categoria = db.session.get(CategoriaProfissional, categoria_id)
    if not categoria or not categoria.ativo:
        return jsonify({'erro': 'Categoria profissional não encontrada ou inativa.'}), 404
    
    perfil_nome = 'Atendente' if pode_login else 'Atendente'
    perfil = Perfil.query.filter_by(nome=perfil_nome).first()
    if not perfil:
        return jsonify({'erro': 'Perfil padrão não encontrado no sistema.'}), 500
    
    usuario = Usuario(
        nome=nome,
        email=email,
        perfil=perfil,
        ativo=ativo,
        pode_login=pode_login
    )
    
    if pode_login:
        senha = dados.get('senha')
        if not senha:
            return jsonify({'erro': 'Senha é obrigatória para criar conta com login.'}), 400
        usuario.definir_senha(senha)
    else:
        senha_aleatoria = secrets.token_urlsafe(32)
        usuario.definir_senha(senha_aleatoria)
    
    profissional = Profissional(
        categoria=categoria,
        telefone_profissional=telefone or None,
        observacoes=observacoes or None
    )
    usuario.profissional = profissional
    
    try:
        db.session.add(usuario)
        db.session.flush()
        
        registro_data = dados.get('registro')
        if registro_data:
            conselho = (registro_data.get('conselho') or '').strip().upper()
            numero = (registro_data.get('numero') or '').strip()
            uf = (registro_data.get('uf') or '').strip().upper()
            
            if conselho and numero and uf:
                registro = RegistroProfissional(
                    profissional=profissional,
                    conselho=conselho,
                    numero=numero,
                    uf=uf,
                    situacao='informado',
                    principal=True
                )
                db.session.add(registro)
        
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Profissional cadastrado com sucesso!',
            'profissional': _serializar_profissional(usuario)
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': 'Erro ao criar profissional.', 'detalhes': str(e)}), 500


@auth_bp.route('/profissionais/<int:id>', methods=['PUT'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def atualizar_profissional(id):
    """
    Atualiza dados da ficha profissional
    ---
    tags:
      - Profissionais
    summary: Atualiza dados do profissional mantendo histórico
    security:
      - Bearer: []
    parameters:
      - name: id
        in: path
        type: integer
        required: true
      - in: body
        name: body
        required: true
        schema:
          type: object
          properties:
            nome:
              type: string
            email:
              type: string
            telefone:
              type: string
            observacoes:
              type: string
            ativo:
              type: boolean
            pode_login:
              type: boolean
    responses:
      200:
        description: Profissional atualizado
      404:
        description: Profissional não encontrado
    """
    usuario = db.session.get(Usuario, id)
    if not usuario or not usuario.profissional:
        return jsonify({'erro': 'Profissional não encontrado.'}), 404
    
    dados = _json_body()
    
    try:
        if 'nome' in dados and dados['nome']:
            usuario.nome = dados['nome'].strip()
        
        if 'email' in dados and dados['email']:
            novo_email = dados['email'].strip().lower()
            if novo_email != usuario.email:
                existente = Usuario.query.filter_by(email=novo_email).first()
                if existente:
                    return jsonify({'erro': 'Este e-mail já está em uso.'}), 409
                usuario.email = novo_email
        
        if 'telefone' in dados:
            usuario.profissional.telefone_profissional = dados['telefone'].strip() or None
        
        if 'observacoes' in dados:
            usuario.profissional.observacoes = dados['observacoes'].strip() or None
        
        if 'ativo' in dados:
            usuario.ativo = bool(dados['ativo'])
        
        if 'pode_login' in dados:
            novo_estado = bool(dados['pode_login'])
            if novo_estado != usuario.pode_login:
                if novo_estado and not usuario.ativo:
                    return jsonify({'erro': 'Não é possível liberar login para profissional inativa.'}), 400
                usuario.pode_login = novo_estado
                if not novo_estado:
                    usuario.revogar_tokens()
        
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Profissional atualizado com sucesso!',
            'profissional': _serializar_profissional(usuario)
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': 'Erro ao atualizar profissional.', 'detalhes': str(e)}), 500


@auth_bp.route('/profissionais/<int:id>/registros', methods=['POST'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def adicionar_registro_profissional(id):
    """
    Adiciona registro de conselho profissional
    ---
    tags:
      - Profissionais
    summary: Adiciona CRM/CRN/CRP/CREFITO ao profissional
    security:
      - Bearer: []
    parameters:
      - name: id
        in: path
        type: integer
        required: true
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - conselho
            - numero
            - uf
          properties:
            conselho:
              type: string
              example: "CRM"
            numero:
              type: string
              example: "12345"
            uf:
              type: string
              example: "SC"
            principal:
              type: boolean
              default: false
    responses:
      201:
        description: Registro adicionado
      400:
        description: Dados inválidos
      404:
        description: Profissional não encontrado
    """
    usuario = db.session.get(Usuario, id)
    if not usuario or not usuario.profissional:
        return jsonify({'erro': 'Profissional não encontrado.'}), 404
    
    dados = _json_body()
    
    conselho = (dados.get('conselho') or '').strip().upper()
    numero = (dados.get('numero') or '').strip()
    uf = (dados.get('uf') or '').strip().upper()
    principal = bool(dados.get('principal', False))
    
    if not conselho or not numero or not uf:
        return jsonify({'erro': 'Conselho, número e UF são obrigatórios.'}), 400
    
    if len(uf) != 2:
        return jsonify({'erro': 'UF deve ter 2 caracteres.'}), 400
    
    existente = RegistroProfissional.query.filter_by(
        conselho=conselho,
        numero=numero,
        uf=uf
    ).first()
    if existente:
        return jsonify({'erro': 'Este registro já existe para outro profissional.'}), 409
    
    try:
        registro = RegistroProfissional(
            profissional=usuario.profissional,
            conselho=conselho,
            numero=numero,
            uf=uf,
            principal=principal,
            situacao='informado'
        )
        
        db.session.add(registro)
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Registro adicionado com sucesso!',
            'registro': {
                'id': registro.id,
                'conselho': registro.conselho,
                'numero': registro.numero,
                'uf': registro.uf,
                'principal': registro.principal,
                'situacao': registro.situacao
            }
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': 'Erro ao adicionar registro.', 'detalhes': str(e)}), 500


@auth_bp.route('/profissionais/<int:id>/status', methods=['PATCH'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def alterar_status_profissional(id):
    """
    Ativa ou desativa um profissional
    ---
    tags:
      - Profissionais
    summary: Altera status ativo/inativo sem apagar histórico
    security:
      - Bearer: []
    parameters:
      - name: id
        in: path
        type: integer
        required: true
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - ativo
          properties:
            ativo:
              type: boolean
    responses:
      200:
        description: Status atualizado
      404:
        description: Profissional não encontrado
    """
    usuario = db.session.get(Usuario, id)
    if not usuario or not usuario.profissional:
        return jsonify({'erro': 'Profissional não encontrado.'}), 404
    
    dados = _json_body()
    
    if 'ativo' not in dados or not isinstance(dados['ativo'], bool):
        return jsonify({'erro': 'O campo "ativo" é obrigatório e deve ser booleano.'}), 400
    
    novo_estado = dados['ativo']
    
    try:
        usuario.ativo = novo_estado
        if not novo_estado:
            usuario.pode_login = False
            usuario.revogar_tokens()
        
        db.session.commit()
        
        return jsonify({
            'mensagem': f'Profissional {"ativado" if novo_estado else "desativado"} com sucesso!',
            'profissional': _serializar_profissional(usuario)
        }), 200
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': 'Erro ao alterar status.', 'detalhes': str(e)}), 500


# =============================================================================
# ENDPOINTS: AUTENTICAÇÃO E CONTAS EXISTENTES
# =============================================================================

@auth_bp.route('/login', methods=['POST'])
def login():
    """Autentica uma conta operacional.
    ---
    tags:
      - Autenticação
    consumes:
      - application/json
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [email, senha]
          properties:
            email:
              type: string
              format: email
              example: atendente@liga.com
            senha:
              type: string
              format: password
              example: senha_sintetica
    responses:
      200:
        description: |
          Login realizado. Se MFA estiver habilitado na conta, retorna
          `{ "mfa_required": true, "challenge_id": "...", "method": "email" }`
          e NAO define cookie. O cliente deve chamar
          `POST /api/mfa/challenges/<challenge_id>/verify` com o codigo
          recebido. Caso contrario, define o cookie de acesso normalmente.
      400:
        description: Corpo JSON ou campos obrigatórios inválidos.
      401:
        description: Credenciais inválidas ou conta sem acesso.
    """
    dados = _json_body()
    email = (dados.get('email') or '').strip().lower()
    senha = dados.get('senha') or ''

    if not email or not senha:
        return jsonify({'erro': 'E-mail e senha são obrigatórios.'}), 400

    usuario = Usuario.query.filter_by(email=email).first()
    if not usuario or not usuario.pode_autenticar():
        return jsonify({'erro': 'E-mail ou senha inválidos.'}), 401

    if not usuario.verificar_senha(senha):
        return jsonify({'erro': 'E-mail ou senha inválidos.'}), 401

    # Desvio para o segundo fator, quando habilitado na conta.
    # Nenhum cookie e emitido aqui: apenas o desafio. O cookie so e
    # definido apos a verificacao do codigo em
    # POST /api/mfa/challenges/<challenge_id>/verify.
    if usuario.mfa_enabled:
        from app.mfa.services.challenge import create_challenge

        challenge = create_challenge(
            usuario,
            source_ip=request.remote_addr,
            user_agent=request.headers.get('User-Agent'),
        )
        return jsonify({
            'mfa_required': True,
            'challenge_id': challenge.challenge_id,
            'method': challenge.method,
        }), 200

    perfil = usuario.perfil.nome if usuario.perfil else None
    
    token = create_access_token(
        identity=str(usuario.id),
        additional_claims={
            'perfil': perfil,
            'token_version': usuario.token_version or 1
        },
    )
    
    response = make_response(jsonify({
        'usuario': _usuario_publico(usuario),
    }), 200)
    set_access_cookies(response, token)
    return response


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def current_user():
    """Retorna o usuário autenticado após validar JWT e token_version."""
    usuario_id = get_jwt_identity()
    usuario = db.session.get(Usuario, int(usuario_id))

    if not usuario or not usuario.pode_autenticar():
        return jsonify({'erro': 'Sessão inválida ou conta sem acesso.'}), 401

    return jsonify({'usuario': _usuario_publico(usuario)}), 200


@auth_bp.route('/logout', methods=['POST'])
@jwt_required()
def logout():
    """Revoga todos os tokens atuais do usuário autenticado."""
    usuario_id = get_jwt_identity()
    usuario = db.session.get(Usuario, int(usuario_id))

    if usuario:
        usuario.revogar_tokens()
        db.session.commit()

    response = make_response(jsonify({'mensagem': 'Sessão encerrada com sucesso.'}), 200)
    unset_jwt_cookies(response)
    return response


@auth_bp.route('/registrar', methods=['POST'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def registrar():
    """
    Cadastra uma conta operacional ou profissional com vínculo a especialidades.
    ---
    tags:
      - Usuários
    summary: Cadastra novo usuário com perfil e especialidades
    description: |
      Cria uma nova conta no sistema com as seguintes características:
      - Pode ser operacional (Atendente, Enfermeira, Coordenadora)
      - Pode ser profissional de saúde com vínculo a especialidades
      - O campo `especialista_ids` permite vincular o usuário a uma ou mais especialidades
      - O vínculo com especialidades é útil para profissionais que realizam atendimentos
      
      **Para cadastrar um Profissional de Saúde:**
      - Informe `perfil: "Profissional"`
      - Informe `categoria_profissional` (ex: "Fisioterapeuta", "Médico", etc.)
      - Opcionalmente, informe `telefone_profissional`, `observacoes_profissionais`
      - Opcionalmente, informe `registro_conselho`, `registro_numero`, `registro_uf`
      - O campo `pode_login` será automaticamente definido como `false` para profissionais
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
          required:
            - nome
            - email
            - perfil
          properties:
            nome:
              type: string
              example: "Ana Souza"
              description: "Nome completo do usuário"
            email:
              type: string
              format: email
              example: "ana@liga.com"
              description: "E-mail único para login"
            senha:
              type: string
              format: password
              example: "senha_sintetica"
              description: "Senha para login (obrigatória se pode_login=true)"
            perfil:
              type: string
              enum: [Coordenadora, Enfermeira, Atendente, Profissional]
              example: "Atendente"
              description: "Perfil de acesso no sistema"
            ativo:
              type: boolean
              default: true
              description: "Status da conta (ativa/inativa)"
            pode_login:
              type: boolean
              default: true
              description: "Permissão para fazer login no sistema (para 'Profissional', padrão é false)"
            especialista_ids:
              type: array
              items:
                type: integer
              example: [1, 2, 3]
              description: "IDs das especialidades para vincular ao usuário (opcional)"
            categoria_profissional:
              type: string
              example: "Fisioterapeuta"
              description: "Categoria profissional (obrigatório para perfil 'Profissional')"
            telefone_profissional:
              type: string
              example: "48999998888"
              description: "Telefone profissional (opcional)"
            observacoes_profissionais:
              type: string
              example: "Especialista em reabilitação pélvica"
              description: "Observações sobre a atuação profissional (opcional)"
            registro_conselho:
              type: string
              example: "CREFITO"
              description: "Conselho profissional (ex: CRM, COREN, CREFITO, CRP) (opcional)"
            registro_numero:
              type: string
              example: "12345"
              description: "Número do registro no conselho (opcional)"
            registro_uf:
              type: string
              example: "SC"
              description: "UF do registro profissional (opcional, padrão: SC)"
    responses:
      201:
        description: Conta criada com sucesso.
      400:
        description: Dados inválidos ou campos obrigatórios faltando.
      403:
        description: Perfil sem permissão para criar usuários.
      409:
        description: E-mail já cadastrado.
      500:
        description: Erro interno ao criar conta.
    """
    dados = _json_body()
    nome = (dados.get('nome') or '').strip()
    email = (dados.get('email') or '').strip().lower()
    nome_perfil = (dados.get('perfil') or 'Atendente').strip()
    pode_login = bool(dados.get('pode_login', True))
    ativo = bool(dados.get('ativo', True))
    senha = dados.get('senha') or ''
    especialista_ids = dados.get('especialista_ids')

    if not nome or not email:
        return jsonify({'erro': 'Nome e e-mail são obrigatórios.'}), 400
    
    if nome_perfil not in PERFIS_ACESSO_INICIAIS:
        return jsonify({'erro': 'Perfil não permitido nesta etapa.'}), 400
    
    if pode_login and not senha:
        return jsonify({'erro': 'Senha é obrigatória quando pode_login=true.'}), 400
    
    if Usuario.query.filter_by(email=email).first():
        return jsonify({'erro': 'Este e-mail já está cadastrado.'}), 409

    perfil = Perfil.query.filter_by(nome=nome_perfil).first()
    if not perfil:
        return jsonify({'erro': 'Perfil não encontrado no banco de dados.'}), 400

    if not senha:
        senha = secrets.token_urlsafe(32)

    usuario = Usuario(
        nome=nome,
        email=email,
        perfil=perfil,
        ativo=ativo,
        pode_login=pode_login,
        token_version=1
    )
    usuario.definir_senha(senha)

    is_profissional = nome_perfil == 'Profissional'
    
    if is_profissional:
        categoria_nome = dados.get('categoria_profissional')
        if not categoria_nome:
            return jsonify({'erro': 'Categoria profissional é obrigatória para perfil "Profissional".'}), 400
        
        categoria = CategoriaProfissional.query.filter_by(nome=categoria_nome).first()
        if not categoria:
            categoria = CategoriaProfissional.query.filter_by(codigo=categoria_nome.upper().replace(' ', '_')).first()
        
        if not categoria:
            codigo = categoria_nome.upper().replace(' ', '_').replace('(', '').replace(')', '')
            categoria = CategoriaProfissional(
                codigo=codigo,
                nome=categoria_nome,
                conselho_padrao=dados.get('registro_conselho'),
                exige_registro=True,
                ativo=True
            )
            db.session.add(categoria)
            db.session.flush()
        
        profissional = Profissional(
            categoria=categoria,
            telefone_profissional=dados.get('telefone_profissional'),
            observacoes=dados.get('observacoes_profissionais')
        )
        usuario.profissional = profissional
        
        if dados.get('registro_conselho') and dados.get('registro_numero'):
            registro = RegistroProfissional(
                profissional=profissional,
                conselho=dados.get('registro_conselho').upper(),
                numero=dados.get('registro_numero'),
                uf=dados.get('registro_uf', 'SC').upper(),
                situacao='informado',
                principal=True
            )
            db.session.add(registro)

    if especialista_ids and isinstance(especialista_ids, list):
        from app.agendamento.models import Especialidade
        especialidades = Especialidade.query.filter(
            Especialidade.id.in_(especialista_ids),
            Especialidade.ativo.is_(True)
        ).all()
        
        if especialidades:
            ids_encontrados = {e.id for e in especialidades}
            ids_nao_encontrados = set(especialista_ids) - ids_encontrados
            
            if ids_nao_encontrados:
                return jsonify({
                    'erro': f'Especialidade(s) não encontrada(s) ou inativa(s): {list(ids_nao_encontrados)}'
                }), 400
            
            usuario.especialidades_vinculadas.extend(especialidades)

    try:
        db.session.add(usuario)
        db.session.commit()
        
        resultado = _usuario_publico(usuario)
        
        if is_profissional and usuario.profissional:
            resultado['profissional'] = {
                'id': usuario.profissional.id,
                'categoria': usuario.profissional.categoria.nome if usuario.profissional.categoria else None,
                'telefone': usuario.profissional.telefone_profissional,
                'observacoes': usuario.profissional.observacoes
            }
            if usuario.profissional.registros:
                resultado['registros'] = [{
                    'conselho': r.conselho,
                    'numero': r.numero,
                    'uf': r.uf
                } for r in usuario.profissional.registros]
        
        return jsonify(resultado), 201
        
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO REGISTRAR] {str(e)}")
        return jsonify({'erro': 'Não foi possível criar a conta.', 'detalhes': str(e)}), 500


@auth_bp.route('/usuarios', methods=['GET'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def listar_usuarios():
    """Lista contas e seus estados de acesso.
    ---
    tags:
      - Usuários
    security:
      - Bearer: []
    responses:
      200:
        description: Lista de usuários.
        schema:
          type: array
          items:
            $ref: '#/definitions/UsuarioResumo'
      403:
        description: Perfil sem permissão.
    definitions:
      UsuarioResumo:
        type: object
        properties:
          id: {type: integer}
          nome: {type: string}
          email: {type: string}
          perfil: {type: string, nullable: true}
          ativo: {type: boolean}
          pode_login: {type: boolean}
    """
    usuarios = Usuario.query.order_by(Usuario.nome.asc()).all()
    return jsonify([_usuario_publico(usuario) for usuario in usuarios]), 200


# =============================================================================
# NOVOS ENDPOINTS: GESTÃO AVANÇADA DE USUÁRIOS
# =============================================================================

@auth_bp.route('/usuarios/<int:id>', methods=['PUT'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def atualizar_usuario(id):
    """
    Atualiza os dados de um usuário existente
    ---
    tags:
      - Usuários
    summary: Atualiza dados cadastrais de um usuário
    description: |
      Permite que a Coordenadora atualize os dados de um usuário, incluindo:
      - Nome
      - E-mail
      - Perfil de acesso
      - Status da conta (ativo/inativo)
      - Permissão de login
      - Senha (opcional)
    security:
      - Bearer: []
    parameters:
      - name: id
        in: path
        type: integer
        required: true
        description: ID do usuário a ser atualizado
      - in: body
        name: body
        required: true
        schema:
          type: object
          properties:
            nome:
              type: string
              example: "Ana Souza Silva"
              description: "Novo nome completo do usuário"
            email:
              type: string
              format: email
              example: "ana.souza@liga.com"
              description: "Novo e-mail do usuário"
            perfil:
              type: string
              enum: [Coordenadora, Enfermeira, Atendente, Profissional]
              example: "Enfermeira"
              description: "Novo perfil de acesso"
            ativo:
              type: boolean
              example: true
              description: "Status da conta (ativo/inativo)"
            pode_login:
              type: boolean
              example: true
              description: "Permissão para fazer login"
            senha:
              type: string
              format: password
              example: "nova_senha_123"
              description: "Nova senha (opcional - se não informada, mantém a atual)"
    responses:
      200:
        description: Usuário atualizado com sucesso
      400:
        description: Dados inválidos
      401:
        description: Token JWT ausente ou inválido
      403:
        description: Perfil sem permissão para esta ação
      404:
        description: Usuário não encontrado
      409:
        description: E-mail já está em uso por outro usuário
    """
    usuario = db.session.get(Usuario, id)
    if not usuario:
        return jsonify({'erro': 'Usuário não encontrado.'}), 404

    dados = _json_body()
    
    try:
        # Atualiza nome
        if 'nome' in dados and dados['nome']:
            usuario.nome = dados['nome'].strip()
        
        # Atualiza e-mail
        if 'email' in dados and dados['email']:
            novo_email = dados['email'].strip().lower()
            if novo_email != usuario.email:
                existente = Usuario.query.filter_by(email=novo_email).first()
                if existente and existente.id != usuario.id:
                    return jsonify({'erro': 'Este e-mail já está em uso por outro usuário.'}), 409
                usuario.email = novo_email
        
        # Atualiza perfil
        if 'perfil' in dados and dados['perfil']:
            nome_perfil = dados['perfil'].strip()
            if nome_perfil not in PERFIS_ACESSO_INICIAIS:
                return jsonify({'erro': f'Perfil "{nome_perfil}" não é válido.'}), 400
            
            perfil = Perfil.query.filter_by(nome=nome_perfil).first()
            if not perfil:
                return jsonify({'erro': f'Perfil "{nome_perfil}" não encontrado.'}), 404
            usuario.perfil = perfil
        
        # Atualiza status (ativo)
        if 'ativo' in dados:
            usuario.ativo = bool(dados['ativo'])
            if not usuario.ativo:
                usuario.pode_login = False
                usuario.revogar_tokens()
        
        # Atualiza permissão de login
        if 'pode_login' in dados:
            novo_estado = bool(dados['pode_login'])
            if novo_estado != usuario.pode_login:
                if novo_estado and not usuario.ativo:
                    return jsonify({'erro': 'Não é possível liberar login para uma conta inativa.'}), 400
                usuario.pode_login = novo_estado
                if not novo_estado:
                    usuario.revogar_tokens()
        
        # Atualiza senha
        if 'senha' in dados and dados['senha']:
            senha = dados['senha'].strip()
            if len(senha) < 8:
                return jsonify({'erro': 'A senha deve ter pelo menos 8 caracteres.'}), 400
            usuario.definir_senha(senha)
            usuario.revogar_tokens()
        
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Usuário atualizado com sucesso!',
            'usuario': _usuario_publico(usuario)
        }), 200
        
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO ATUALIZAR USUARIO] {str(e)}")
        return jsonify({'erro': 'Erro ao atualizar usuário.', 'detalhes': str(e)}), 500


@auth_bp.route('/usuarios/<int:id>/reativar', methods=['PATCH'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def reativar_usuario(id):
    """
    Reativa uma conta que foi desativada
    ---
    tags:
      - Usuários
    summary: Reativa uma conta desativada
    description: |
      Reativa uma conta que estava desativada (soft delete).
      A reativação também libera automaticamente o login do usuário.
    security:
      - Bearer: []
    parameters:
      - name: id
        in: path
        type: integer
        required: true
        description: ID do usuário a ser reativado
    responses:
      200:
        description: Conta reativada com sucesso
      400:
        description: Usuário já está ativo
      401:
        description: Token JWT ausente ou inválido
      403:
        description: Perfil sem permissão para esta ação
      404:
        description: Usuário não encontrado
    """
    usuario = db.session.get(Usuario, id)
    if not usuario:
        return jsonify({'erro': 'Usuário não encontrado.'}), 404
    
    if usuario.ativo:
        return jsonify({'erro': 'Usuário já está ativo.'}), 400
    
    try:
        usuario.ativo = True
        usuario.pode_login = True
        usuario.token_version = 1
        
        db.session.commit()
        
        return jsonify({
            'mensagem': 'Conta reativada com sucesso!',
            'usuario': _usuario_publico(usuario)
        }), 200
        
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO REATIVAR USUARIO] {str(e)}")
        return jsonify({'erro': 'Erro ao reativar usuário.', 'detalhes': str(e)}), 500


@auth_bp.route('/usuarios/<int:id>/historico', methods=['GET'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def historico_usuario(id):
    """
    Retorna o histórico de alterações de um usuário
    ---
    tags:
      - Usuários
    summary: Consulta histórico de alterações do usuário
    description: |
      Retorna todas as alterações registradas para um usuário específico,
      incluindo criações, atualizações, ativações, desativações e alterações
      de permissão de login.
      
      **Nota:** Este endpoint requer que o modelo de histórico esteja implementado
      no banco de dados. Atualmente retorna uma lista vazia com uma mensagem
      informativa.
    security:
      - Bearer: []
    parameters:
      - name: id
        in: path
        type: integer
        required: true
        description: ID do usuário para consultar o histórico
      - name: limite
        in: query
        type: integer
        required: false
        default: 50
        description: Número máximo de registros a serem retornados
      - name: pagina
        in: query
        type: integer
        required: false
        default: 1
        description: Número da página para paginação
    responses:
      200:
        description: Histórico retornado com sucesso
      401:
        description: Token JWT ausente ou inválido
      403:
        description: Perfil sem permissão para esta ação
      404:
        description: Usuário não encontrado
    """
    usuario = db.session.get(Usuario, id)
    if not usuario:
        return jsonify({'erro': 'Usuário não encontrado.'}), 404
    
    # TODO: Implementar quando modelo de histórico estiver pronto
    # Por enquanto retorna lista vazia
    return jsonify({
        'mensagem': 'Funcionalidade em desenvolvimento. O histórico será implementado em breve.',
        'usuario_id': id,
        'total': 0,
        'historico': []
    }), 200


@auth_bp.route('/usuarios/filtros', methods=['GET'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def listar_usuarios_com_filtros():
    """
    Lista usuários com filtros avançados
    ---
    tags:
      - Usuários
    summary: Lista usuários com filtros e paginação
    description: |
      Retorna a lista de usuários com suporte a filtros por:
      - Perfil
      - Status (ativo/inativo)
      - Busca por nome ou e-mail
      - Paginação
    security:
      - Bearer: []
    parameters:
      - name: perfil
        in: query
        type: string
        required: false
        enum: [Coordenadora, Enfermeira, Atendente, Profissional]
        description: Filtra por perfil de acesso
      - name: ativo
        in: query
        type: boolean
        required: false
        description: Filtra por status da conta (true/false)
      - name: busca
        in: query
        type: string
        required: false
        description: Busca por nome ou e-mail (parcial)
      - name: limite
        in: query
        type: integer
        required: false
        default: 50
        description: Número máximo de resultados
      - name: pagina
        in: query
        type: integer
        required: false
        default: 1
        description: Número da página
    responses:
      200:
        description: Lista de usuários filtrada
      401:
        description: Token JWT ausente ou inválido
      403:
        description: Perfil sem permissão para esta ação
    """
    try:
        query = Usuario.query
        
        # Filtro por perfil
        perfil = request.args.get('perfil')
        if perfil and perfil in PERFIS_ACESSO_INICIAIS:
            perf = Perfil.query.filter_by(nome=perfil).first()
            if perf:
                query = query.filter_by(perfil_id=perf.id)
        
        # Filtro por status
        ativo = request.args.get('ativo')
        if ativo is not None:
            query = query.filter_by(ativo=ativo.lower() == 'true')
        
        # Busca por nome ou e-mail
        busca = request.args.get('busca')
        if busca:
            termo = f"%{busca.strip()}%"
            query = query.filter(
                db.or_(
                    Usuario.nome.ilike(termo),
                    Usuario.email.ilike(termo)
                )
            )
        
        # Paginação
        limite = request.args.get('limite', 50, type=int)
        pagina = request.args.get('pagina', 1, type=int)
        offset = (pagina - 1) * limite
        
        total = query.count()
        usuarios = query.order_by(Usuario.nome.asc()).offset(offset).limit(limite).all()
        
        return jsonify({
            'total': total,
            'pagina': pagina,
            'limite': limite,
            'usuarios': [_usuario_publico(u) for u in usuarios]
        }), 200
        
    except Exception as e:
        print(f"[ERRO LISTAR USUARIOS FILTRADOS] {str(e)}")
        return jsonify({'erro': 'Erro ao listar usuários.', 'detalhes': str(e)}), 500


@auth_bp.route('/usuarios/<int:id>/acesso', methods=['PATCH'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def alterar_acesso_usuario(id):
    """Libera ou revoga o login de uma conta.
    ---
    tags:
      - Usuários
    security:
      - Bearer: []
    parameters:
      - in: path
        name: id
        required: true
        type: integer
        description: ID do usuário que terá o acesso alterado.
      - in: body
        name: body
        required: true
        schema:
          type: object
          required: [pode_login]
          properties:
            pode_login:
              type: boolean
              example: true
    responses:
      200:
        description: Estado de login atualizado.
      400:
        description: O acesso não pode ser liberado para conta inativa ou payload inválido.
      403:
        description: Perfil sem permissão.
      404:
        description: Usuário não encontrado.
    """
    usuario = db.session.get(Usuario, id)
    if not usuario:
        return jsonify({'erro': 'Usuário não encontrado.'}), 404

    dados = _json_body()
    if not isinstance(dados.get('pode_login'), bool):
        return jsonify({'erro': 'O campo pode_login deve ser booleano.'}), 400

    novo_estado = dados['pode_login']
    if novo_estado and not usuario.ativo:
        return jsonify({
            'erro': 'Não é possível liberar login para uma conta inativa.'
        }), 400

    solicitante_id = get_jwt_identity()
    if str(usuario.id) == str(solicitante_id) and not novo_estado:
        return jsonify({'erro': 'A conta autenticada não pode revogar o próprio acesso.'}), 400

    usuario.pode_login = novo_estado
    
    if not novo_estado:
        usuario.revogar_tokens()

    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({'erro': 'Não foi possível atualizar o acesso.'}), 500

    return jsonify({
        'mensagem': 'Acesso atualizado com sucesso.',
        'usuario': _usuario_publico(usuario),
    }), 200


@auth_bp.route('/usuarios/<int:id>/desativar', methods=['PATCH'])
@jwt_required()
@requer_perfil_db(PERFIS_ADMIN)
def desativar_usuario(id):
    """Desativa uma conta e bloqueia automaticamente o login.
    ---
    tags:
      - Usuários
    security:
      - Bearer: []
    parameters:
      - in: path
        name: id
        required: true
        type: integer
    responses:
      200:
        description: Conta desativada e login bloqueado.
      404:
        description: Usuário não encontrado.
    """
    usuario = db.session.get(Usuario, id)
    if not usuario:
        return jsonify({'erro': 'Usuário não encontrado.'}), 404

    usuario.ativo = False
    usuario.pode_login = False
    usuario.revogar_tokens()
    
    try:
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({'erro': 'Não foi possível desativar a conta.'}), 500

    return jsonify({
        'mensagem': 'Conta desativada e login bloqueado.',
        'usuario': _usuario_publico(usuario),
    }), 200