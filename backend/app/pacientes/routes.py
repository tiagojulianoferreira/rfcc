# app/pacientes/routes.py

"""
Module: app.pacientes.routes
Description: Endpoints de gestão de pacientes, triagem clínica, prontuários, exames preventivos e administração de procedimentos.

ATUALIZADO: Novos campos para conformidade com SUS e prestação de contas:
- sexo: Sexo biológico do paciente (Feminino, Masculino, Outro)
- raca_cor: Autodeclaração de raça/cor conforme padrão IBGE
- data_atendimento: Data física do atendimento (separada da data de registro)
- paciente_oncologico: Flag para atendimentos relacionados a tratamento oncológico

ATUALIZADO: listar_pacientes agora suporta busca server-side (q) e paginação
(page, per_page), devolvendo { items, page, per_page, total, pages, has_next, has_previous }.
"""

from datetime import datetime
from flask import jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy import or_
from app.pacientes import pacientes_bp
from app.pacientes.models import Paciente, ProntuarioItem, ExamePreventivo, Procedimento
from app.agendamento.models import Agendamento
from app.utils.decoradores import requer_perfil_db
from app.extensions import db


# =============================================================================
# FUNÇÕES AUXILIARES DE SEGURANÇA E TRATAMENTO
# =============================================================================

def _extrair_usuario_id():
    """Helper para extrair e garantir o ID numérico do JWT de forma segura."""
    identity = get_jwt_identity()
    if isinstance(identity, dict):
        return int(identity.get('id', identity.get('usuario_id', 0)))
    return int(identity)


def _parse_data(data_str):
    """Realiza parse de datas em formato YYYY-MM-DD ou ISO8601."""
    if not data_str:
        return None
    try:
        return datetime.strptime(data_str, '%Y-%m-%d').date()
    except ValueError:
        try:
            return datetime.fromisoformat(data_str.replace('Z', '+00:00')).date()
        except ValueError:
            return None


# =============================================================================
# ENDPOINTS: GESTÃO DE PROCEDIMENTOS & EXAMES (ADMINISTRATIVO E OPERACIONAL)
# =============================================================================

@pacientes_bp.route('/procedimentos', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def listar_procedimentos():
    """
    Retorna a lista de exames e procedimentos ordenados por ordem_exibicao
    ---
    tags:
      - Procedimentos & Exames
    summary: Lista procedimentos e exames cadastrados no sistema
    security:
      - Bearer: []
    parameters:
      - name: incluir_inativos
        in: query
        type: boolean
        required: false
        description: Se verdadeiro, inclui procedimentos desativados (para painel administrativo)
    responses:
      200:
        description: Lista recuperada com sucesso
      401:
        description: Token JWT ausente ou inválido
      500:
        description: Erro interno no servidor
    """
    try:
        incluir_inativos = request.args.get('incluir_inativos', 'false').lower() == 'true'
        
        query = Procedimento.query
        if not incluir_inativos:
            query = query.filter_by(ativo=True)
            
        procedimentos = query.order_by(Procedimento.ordem_exibicao.asc(), Procedimento.nome.asc()).all()
        
        resultado = [{
            'id': p.id,
            'nome': p.nome,
            'categoria': p.categoria,
            'ativo': p.ativo,
            'ordem_exibicao': p.ordem_exibicao
        } for p in procedimentos]

        return jsonify(resultado), 200
    except Exception as e:
        print(f"[ERRO LISTAR PROCEDIMENTOS]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao carregar procedimentos.', 'error': str(e)}), 500


@pacientes_bp.route('/procedimentos', methods=['POST'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def cadastrar_procedimento():
    """
    Cadastra um novo procedimento no sistema via Painel Administrativo
    ---
    tags:
      - Procedimentos & Exames
    summary: Cadastra um novo tipo de procedimento ou exame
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
            - categoria
          properties:
            nome:
              type: string
              example: "Ultrassom Transvaginal"
            categoria:
              type: string
              example: "Ambulatorial"
            ordem_exibicao:
              type: integer
              example: 5
    responses:
      201:
        description: Procedimento criado com sucesso
      400:
        description: Nome duplicado ou dados inválidos
      500:
        description: Erro na gravação
    """
    dados = request.get_json() or {}
    nome = (dados.get('nome') or '').strip()
    categoria = (dados.get('categoria') or '').strip()
    ordem_exibicao = dados.get('ordem_exibicao', 0)

    if not nome or not categoria:
        return jsonify({'msg': 'Nome e categoria são campos obrigatórios.'}), 400

    if Procedimento.query.filter_by(nome=nome).first():
        return jsonify({'msg': f'Já existe um procedimento cadastrado com o nome "{nome}".'}), 400

    novo_procedimento = Procedimento(
        nome=nome,
        categoria=categoria,
        ativo=True,
        ordem_exibicao=int(ordem_exibicao)
    )

    try:
        db.session.add(novo_procedimento)
        db.session.commit()
        return jsonify({
            'id': novo_procedimento.id,
            'nome': novo_procedimento.nome,
            'categoria': novo_procedimento.categoria,
            'ativo': novo_procedimento.ativo,
            'ordem_exibicao': novo_procedimento.ordem_exibicao
        }), 201
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO CADASTRAR PROCEDIMENTO]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao cadastrar procedimento.', 'error': str(e)}), 500


@pacientes_bp.route('/procedimentos/<int:procedimento_id>', methods=['PUT'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def atualizar_procedimento(procedimento_id):
    """
    Atualiza dados de um procedimento ou altera seu status (Soft Delete)
    ---
    tags:
      - Procedimentos & Exames
    summary: Atualiza ou ativa/desativa um procedimento existente
    security:
      - Bearer: []
    parameters:
      - name: procedimento_id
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
            categoria:
              type: string
            ativo:
              type: boolean
            ordem_exibicao:
              type: integer
    responses:
      200:
        description: Procedimento atualizado com sucesso
      404:
        description: Procedimento não encontrado
      500:
        description: Erro na gravação
    """
    procedimento = Procedimento.query.get(procedimento_id)
    if not procedimento:
        return jsonify({'msg': f'Procedimento ID {procedimento_id} não foi encontrado.'}), 404

    dados = request.get_json() or {}

    try:
        if 'nome' in dados and dados['nome']:
            nome_novo = dados['nome'].strip()
            existente = Procedimento.query.filter_by(nome=nome_novo).first()
            if existente and existente.id != procedimento.id:
                return jsonify({'msg': 'Já existe outro procedimento com este nome.'}), 400
            procedimento.nome = nome_novo

        if 'categoria' in dados and dados['categoria']:
            procedimento.categoria = dados['categoria'].strip()

        if 'ativo' in dados:
            procedimento.ativo = bool(dados['ativo'])

        if 'ordem_exibicao' in dados:
            procedimento.ordem_exibicao = int(dados['ordem_exibicao'])

        db.session.commit()
        return jsonify({
            'id': procedimento.id,
            'nome': procedimento.nome,
            'categoria': procedimento.categoria,
            'ativo': procedimento.ativo,
            'ordem_exibicao': procedimento.ordem_exibicao
        }), 200
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO ATUALIZAR PROCEDIMENTO]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao atualizar procedimento.', 'error': str(e)}), 500


@pacientes_bp.route('/procedimentos/reordenar', methods=['PUT'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def reordenar_procedimentos():
    """
    Atualiza a ordem de exibição de múltiplos procedimentos em lote
    ---
    tags:
      - Procedimentos & Exames
    summary: Reordena os procedimentos em lote
    security:
      - Bearer: []
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          properties:
            ordem:
              type: array
              items:
                type: object
                properties:
                  id:
                    type: integer
                  ordem_exibicao:
                    type: integer
    responses:
      200:
        description: Procedimentos reordenados com sucesso
      400:
        description: Formato de dados inválido
      500:
        description: Erro na gravação
    """
    dados = request.get_json() or {}
    lista_ordem = dados.get('ordem', [])

    if not isinstance(lista_ordem, list):
        return jsonify({'msg': 'O parâmetro "ordem" deve ser uma lista de objetos.'}), 400

    try:
        for item in lista_ordem:
            proc_id = item.get('id')
            nova_ordem = item.get('ordem_exibicao')
            if proc_id is not None and nova_ordem is not None:
                proc = Procedimento.query.get(proc_id)
                if proc:
                    proc.ordem_exibicao = int(nova_ordem)

        db.session.commit()
        return jsonify({'success': True, 'msg': 'Ordem dos procedimentos atualizada com sucesso!'}), 200
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO REORDENAR PROCEDIMENTOS]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao reordenar procedimentos.', 'error': str(e)}), 500


# =============================================================================
# ENDPOINTS: PACIENTES, PRONTUÁRIOS E PREVENTIVOS
# =============================================================================

@pacientes_bp.route('/templates', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def listar_templates():
    """
    Retorna os modelos/templates ativos para formulários dinâmicos de atendimento
    ---
    tags:
      - Prontuário & Triagem
    summary: Lista modelos dinâmicos de prontuário
    security:
      - Bearer: []
    responses:
      200:
        description: Lista de modelos retornada com sucesso
      500:
        description: Erro interno ao carregar modelos
    """
    try:
        from app.pacientes.models import TemplateProntuario
        templates = TemplateProntuario.query.filter_by(ativo=True).all()
        return jsonify([{
            'id': t.id,
            'titulo': t.titulo,
            'categoria': t.categoria,
            'descricao': t.descricao,
            'campos_schema': t.campos_schema
        } for t in templates]), 200
    except Exception as e:
        return jsonify({'msg': 'Erro interno ao carregar templates.', 'error': str(e)}), 500


@pacientes_bp.route('', methods=['GET'], strict_slashes=False)
@pacientes_bp.route('/', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def listar_pacientes():
    """
    Retorna a listagem paginada de pacientes, com filtro opcional por nome, CPF ou CNS.
    ---
    tags:
      - Pacientes
    summary: Lista pacientes com busca e paginação server-side
    security:
      - Bearer: []
    parameters:
      - name: q
        in: query
        type: string
        required: false
        description: Termo de busca (nome, CPF ou CNS). Case-insensitive.
      - name: page
        in: query
        type: integer
        required: false
        default: 1
        description: Página (1-based)
      - name: per_page
        in: query
        type: integer
        required: false
        default: 25
        description: Itens por página (máx. 100)
    responses:
      200:
        description: Página de pacientes recuperada com sucesso
      401:
        description: Token JWT ausente ou inválido
      403:
        description: Perfil sem permissão
      500:
        description: Erro interno no servidor
    """
    try:
        # --- Paginação ---
        try:
            page = max(1, int(request.args.get('page', 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            per_page = int(request.args.get('per_page', 25))
        except (TypeError, ValueError):
            per_page = 25
        per_page = max(1, min(100, per_page))

        # --- Busca ---
        q_raw = (request.args.get('q') or '').strip()
        query = Paciente.query

        if q_raw:
            # Se o termo contém apenas dígitos (CPF/CNS), filtra por esses campos.
            # Caso contrário, busca por nome com ILIKE.
            digits_only = ''.join(filter(str.isdigit, q_raw))
            looks_like_document = (
                len(digits_only) >= 3
                and digits_only == ''.join(c for c in q_raw if c not in '.-/ ')
            )

            if looks_like_document:
                like_doc = f'%{digits_only}%'
                filtros = [Paciente.cpf.like(like_doc)]
                if hasattr(Paciente, 'cns'):
                    filtros.append(Paciente.cns.like(like_doc))
                query = query.filter(or_(*filtros))
            else:
                like_name = f'%{q_raw}%'
                query = query.filter(Paciente.nome.ilike(like_name))

        # --- Ordenação + paginação ---
        query = query.order_by(Paciente.nome.asc())
        pagination = query.paginate(page=page, per_page=per_page, error_out=False)
        pacientes = pagination.items

        items = [{
            'id': p.id,
            'nome': p.nome,
            'cpf': p.cpf,
            'telefone': p.telefone,
            'cns': getattr(p, 'cns', None),
            'rua': getattr(p, 'rua', None),
            'numero': getattr(p, 'numero', None),
            'bairro': getattr(p, 'bairro', None),
            'cidade': getattr(p, 'cidade', None),
            'estado': getattr(p, 'estado', None),
            'cep': getattr(p, 'cep', None),
            'data_nascimento': p.data_nascimento.isoformat() if p.data_nascimento else None,
            'cadastro_parcial': p.cadastro_parcial,
            'status': p.status,
            'data_cadastro': p.data_cadastro.isoformat() if p.data_cadastro else None,
            # ===== NOVOS CAMPOS =====
            'sexo': p.sexo,
            'raca_cor': p.raca_cor
        } for p in pacientes]

        return jsonify({
            'items': items,
            'page': pagination.page,
            'per_page': pagination.per_page,
            'total': pagination.total,
            'pages': pagination.pages,
            'has_next': pagination.has_next,
            'has_previous': pagination.has_prev,
        }), 200
    except Exception as e:
        print(f"[ERRO LISTAR PACIENTES]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao listar pacientes.', 'error': str(e)}), 500


@pacientes_bp.route('/<int:paciente_id>', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def obter_paciente(paciente_id):
    """
    Busca os dados cadastrais detalhados de uma paciente específica pelo ID
    ---
    tags:
      - Pacientes
    summary: Obtém a ficha de uma paciente
    security:
      - Bearer: []
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
        description: ID numérico da paciente
    responses:
      200:
        description: Paciente encontrada com sucesso
      404:
        description: Paciente não encontrada
      500:
        description: Erro interno no servidor
    """
    try:
        paciente = Paciente.query.get(paciente_id)
        if not paciente:
            return jsonify({'msg': f'Paciente com ID {paciente_id} não foi encontrada.'}), 404

        return jsonify({
            'id': paciente.id,
            'nome': paciente.nome,
            'cpf': paciente.cpf,
            'telefone': paciente.telefone,
            'cns': getattr(paciente, 'cns', None),
            'rua': getattr(paciente, 'rua', None),
            'numero': getattr(paciente, 'numero', None),
            'bairro': getattr(paciente, 'bairro', None),
            'cidade': getattr(paciente, 'cidade', None),
            'estado': getattr(paciente, 'estado', None),
            'cep': getattr(paciente, 'cep', None),
            'data_nascimento': paciente.data_nascimento.isoformat() if paciente.data_nascimento else None,
            'cadastro_parcial': paciente.cadastro_parcial,
            'status': paciente.status,
            'data_cadastro': paciente.data_cadastro.isoformat() if paciente.data_cadastro else None,
            # ===== NOVOS CAMPOS =====
            'sexo': paciente.sexo,
            'raca_cor': paciente.raca_cor
        }), 200
    except Exception as e:
        return jsonify({'msg': 'Erro interno ao buscar paciente.', 'error': str(e)}), 500


@pacientes_bp.route('', methods=['POST'], strict_slashes=False)
@pacientes_bp.route('/', methods=['POST'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Atendente', 'Enfermeira'])
def cadastrar_paciente():
    """
    Cadastra uma nova paciente ou salva pré-cadastro no sistema
    ---
    tags:
      - Pacientes
    summary: Cadastra uma paciente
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
            - cpf
          properties:
            nome:
              type: string
              example: "Maria das Dores"
            cpf:
              type: string
              example: "00011122233"
            telefone:
              type: string
              example: "48999998888"
            data_nascimento:
              type: string
              example: "1980-01-15"
            cadastro_parcial:
              type: boolean
              example: false
            # ===== NOVOS CAMPOS =====
            sexo:
              type: string
              enum: [Feminino, Masculino, Outro]
              example: "Feminino"
              description: "Sexo biológico do paciente"
            raca_cor:
              type: string
              enum: [Branca, Preta, Parda, Amarela, Indígena, Não Declarada]
              example: "Parda"
              description: "Autodeclaração de raça/cor conforme padrão IBGE"
    responses:
      201:
        description: Paciente cadastrada com sucesso
      400:
        description: Campos obrigatórios ausentes ou CPF duplicado
      500:
        description: Erro na gravação
    """
    dados = request.get_json() or {}
    nome = dados.get('nome')
    cpf = dados.get('cpf')
    
    if not nome or not cpf:
        return jsonify({'msg': 'Nome e CPF são campos obrigatórios.'}), 400
        
    cpf_limpo = ''.join(filter(str.isdigit, str(cpf)))
    if Paciente.query.filter_by(cpf=cpf_limpo).first():
        return jsonify({'msg': 'Já existe um paciente cadastrado com este CPF.'}), 400
        
    usuario_id_criador = _extrair_usuario_id()
    data_nascimento = _parse_data(dados.get('data_nascimento'))

    novo_paciente = Paciente(
        nome=nome,
        cpf=cpf_limpo,
        telefone=''.join(filter(str.isdigit, str(dados.get('telefone', '')))) or None,
        data_nascimento=data_nascimento,
        cadastro_parcial=dados.get('cadastro_parcial', False),
        status=dados.get('status', 'Ativo'),
        usuario_id=usuario_id_criador,
        # ===== NOVOS CAMPOS =====
        sexo=dados.get('sexo', 'Feminino'),
        raca_cor=dados.get('raca_cor', 'Não Declarada')
    )
    
    for campo in ['cns', 'rua', 'numero', 'bairro', 'cidade', 'estado', 'cep']:
        if hasattr(novo_paciente, campo) and campo in dados:
            setattr(novo_paciente, campo, dados.get(campo))

    try:
        db.session.add(novo_paciente)
        db.session.commit()
        return jsonify({
            'id': novo_paciente.id,
            'nome': novo_paciente.nome,
            'cpf': novo_paciente.cpf,
            'telefone': novo_paciente.telefone,
            'data_nascimento': novo_paciente.data_nascimento.isoformat() if novo_paciente.data_nascimento else None,
            'cadastro_parcial': novo_paciente.cadastro_parcial,
            'status': novo_paciente.status,
            'data_cadastro': novo_paciente.data_cadastro.isoformat() if novo_paciente.data_cadastro else None,
            # ===== NOVOS CAMPOS =====
            'sexo': novo_paciente.sexo,
            'raca_cor': novo_paciente.raca_cor
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'msg': 'Erro interno ao salvar paciente.', 'error': str(e)}), 500


@pacientes_bp.route('/<int:paciente_id>', methods=['PUT'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def atualizar_paciente(paciente_id):
    """
    Atualiza as informações cadastrais e de endereço de uma paciente
    ---
    tags:
      - Pacientes
    summary: Atualiza o cadastro de uma paciente
    security:
      - Bearer: []
    parameters:
      - name: paciente_id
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
            telefone:
              type: string
            data_nascimento:
              type: string
            cadastro_parcial:
              type: boolean
            # ===== NOVOS CAMPOS =====
            sexo:
              type: string
              enum: [Feminino, Masculino, Outro]
            raca_cor:
              type: string
              enum: [Branca, Preta, Parda, Amarela, Indígena, Não Declarada]
    responses:
      200:
        description: Ficha cadastral atualizada com sucesso
      404:
        description: Paciente não encontrada
      500:
        description: Erro ao atualizar dados
    """
    paciente = Paciente.query.get(paciente_id)
    if not paciente:
        return jsonify({'msg': f'Paciente com ID {paciente_id} não foi encontrada.'}), 404

    dados = request.get_json() or {}

    try:
        if 'nome' in dados and dados['nome']:
            paciente.nome = dados['nome'].strip()

        if 'telefone' in dados:
            paciente.telefone = ''.join(filter(str.isdigit, str(dados['telefone']))) or None

        if 'data_nascimento' in dados and dados['data_nascimento']:
            parsed_date = _parse_data(dados['data_nascimento'])
            if parsed_date:
                paciente.data_nascimento = parsed_date

        if 'cadastro_parcial' in dados:
            paciente.cadastro_parcial = bool(dados['cadastro_parcial'])

        # ===== NOVOS CAMPOS =====
        if 'sexo' in dados and dados['sexo']:
            paciente.sexo = dados['sexo']
        
        if 'raca_cor' in dados and dados['raca_cor']:
            paciente.raca_cor = dados['raca_cor']

        for campo in ['cns', 'rua', 'numero', 'bairro', 'cidade', 'estado', 'cep']:
            if hasattr(paciente, campo) and campo in dados:
                setattr(paciente, campo, dados.get(campo))

        db.session.commit()
        return jsonify({
            'success': True,
            'msg': 'Ficha cadastral atualizada com sucesso!',
            'paciente': {
                'id': paciente.id,
                'nome': paciente.nome,
                'cpf': paciente.cpf,
                'telefone': paciente.telefone,
                'data_nascimento': paciente.data_nascimento.isoformat() if paciente.data_nascimento else None,
                'cadastro_parcial': paciente.cadastro_parcial,
                # ===== NOVOS CAMPOS =====
                'sexo': paciente.sexo,
                'raca_cor': paciente.raca_cor
            }
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'msg': 'Erro ao atualizar dados cadastrais.', 'error': str(e)}), 500


@pacientes_bp.route('/<int:paciente_id>/prontuario', methods=['POST'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Enfermeira', 'Coordenadora'])
def complementar_cadastro_e_triagem(paciente_id):
    """
    Lança novo atendimento/evolução no prontuário, vincula procedimentos executados,
    conclui cadastro parcial e atualiza o status do agendamento para 'realizado'.
    
    ATUALIZADO: Novos campos para conformidade SUS:
    - data_atendimento: Data física do atendimento (obrigatória)
    - paciente_oncologico: Flag para atendimentos relacionados a tratamento oncológico
    ---
    tags:
      - Prontuário & Triagem
    summary: Registra evolução clínica e procedimentos realizados
    security:
      - Bearer: []
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
        description: ID do paciente
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - data_atendimento
          properties:
            descricao_clinica:
              type: string
              example: "Paciente relatou dor pélvica. Realizado exame preventivo."
            procedimentos_ids:
              type: array
              items:
                type: integer
              example: [1, 2, 3]
            dados_dinamicos:
              type: object
              example: {"dum": "2026-08-15", "resultado": "Normal"}
            agendamento_id:
              type: integer
              example: 15
            data_nascimento:
              type: string
              format: date
              example: "1980-01-15"
            telefone:
              type: string
              example: "48999998888"
            template_id:
              type: integer
              example: 1
            # ===== NOVOS CAMPOS =====
            data_atendimento:
              type: string
              format: date
              required: true
              example: "2026-08-20"
              description: "Data em que o atendimento foi realizado"
            paciente_oncologico:
              type: boolean
              default: false
              example: true
              description: "Indica se o atendimento está relacionado a tratamento oncológico"
    responses:
      201:
        description: Evolução registrada com sucesso
      400:
        description: Dados inválidos ou campos obrigatórios faltando
      401:
        description: Token JWT ausente ou inválido
      403:
        description: Perfil sem permissão
      404:
        description: Paciente ou agendamento não encontrado
      500:
        description: Erro na gravação
    """
    paciente = Paciente.query.get(paciente_id)
    if not paciente:
        return jsonify({'msg': f'Paciente com ID {paciente_id} não foi encontrada.'}), 404

    dados = request.get_json() or {}
    
    descricao_clinica = (dados.get('descricao_clinica') or '').strip()
    procedimentos_ids = dados.get('procedimentos_ids', [])
    dados_dinamicos = dados.get('dados_dinamicos', None)

    # ===== NOVOS CAMPOS =====
    data_atendimento_str = dados.get('data_atendimento')
    paciente_oncologico = bool(dados.get('paciente_oncologico', False))

    # 1. Validação defensiva
    if not descricao_clinica and not procedimentos_ids and not dados_dinamicos:
        return jsonify({'msg': 'Informe ao menos a evolução clínica ou selecione um procedimento executado.'}), 400

    # ===== VALIDAÇÃO DATA DE ATENDIMENTO =====
    if not data_atendimento_str:
        return jsonify({'msg': 'A data de atendimento é obrigatória.'}), 400
    
    data_atendimento = _parse_data(data_atendimento_str)
    if not data_atendimento:
        return jsonify({'msg': 'Formato inválido de data de atendimento. Use AAAA-MM-DD.'}), 400

    if not descricao_clinica:
        descricao_clinica = "Atendimento e evolução registrados sem observações textuais adicionais."

    # 2. Tratamento de Agendamento Vinculado
    agendamento_id = dados.get('agendamento_id')
    agendamento = None
    if agendamento_id:
        agendamento = Agendamento.query.get(agendamento_id)
        if not agendamento:
            return jsonify({'msg': f'Agendamento com ID {agendamento_id} não foi encontrado.'}), 404
        if agendamento.paciente_id != paciente.id:
            return jsonify({'msg': f'Inconsistência: O agendamento {agendamento_id} não pertence à paciente ID {paciente.id}.'}), 400

    # 3. Conclusão de Cadastro Parcial (Recepção -> Atendimento)
    if paciente.cadastro_parcial:
        data_nasc_str = dados.get('data_nascimento')
        if not data_nasc_str and not paciente.data_nascimento:
            return jsonify({'msg': 'A data de nascimento é obrigatória para concluir o cadastro parcial.'}), 400

        if data_nasc_str:
            parsed_date = _parse_data(data_nasc_str)
            if not parsed_date:
                return jsonify({'msg': 'Formato inválido de data. Use AAAA-MM-DD.'}), 400
            paciente.data_nascimento = parsed_date

        telefone = dados.get('telefone')
        if telefone:
            paciente.telefone = ''.join(filter(str.isdigit, str(telefone))) or None

        paciente.cadastro_parcial = False

    profissional_id = _extrair_usuario_id()
    
    # 4. Criação do Item de Prontuário
    novo_item = ProntuarioItem(
        paciente_id=paciente.id,
        descricao_clinica=descricao_clinica,
        dados_dinamicos=dados_dinamicos,
        profissional_id=profissional_id,
        data_registro=datetime.now(),
        # ===== NOVOS CAMPOS =====
        data_atendimento=data_atendimento,
        paciente_oncologico=paciente_oncologico
    )

    # 5. VINCULAÇÃO DOS PROCEDIMENTOS (População Automática e Manual)
    if procedimentos_ids and isinstance(procedimentos_ids, list):
        ids_validos = [p_id for p_id in procedimentos_ids if isinstance(p_id, int)]
        if ids_validos:
            procedimentos_encontrados = Procedimento.query.filter(Procedimento.id.in_(ids_validos)).all()
            novo_item.procedimentos.extend(procedimentos_encontrados)

    # Fallback: Se não passou IDs manualmente, mas o agendamento possui um procedimento padrão associado
    if not novo_item.procedimentos and agendamento and getattr(agendamento, 'procedimento_id', None):
        proc_agendado = Procedimento.query.get(agendamento.procedimento_id)
        if proc_agendado:
            novo_item.procedimentos.append(proc_agendado)

    # 6. Atualização do Agendamento
    if agendamento:
        agendamento.status = 'realizado'

    try:
        db.session.add(novo_item)
        db.session.commit()
        return jsonify({
            'success': True,
            'msg': 'Evolução clínica lançada e procedimentos vinculados com sucesso.',
            'prontuario_id': novo_item.id,
            'procedimentos_registrados': [{'id': p.id, 'nome': p.nome} for p in novo_item.procedimentos],
            'paciente': {
                'id': paciente.id,
                'nome': paciente.nome,
                'cadastro_parcial': paciente.cadastro_parcial
            },
            # ===== NOVOS CAMPOS NA RESPOSTA =====
            'data_atendimento': data_atendimento.isoformat(),
            'paciente_oncologico': paciente_oncologico
        }), 201
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO SALVAR PRONTUARIO]: {str(e)}")
        return jsonify({'msg': 'Falha ao salvar prontuário no banco de dados.', 'error': str(e)}), 500


@pacientes_bp.route('/<int:paciente_id>/prontuario', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Enfermeira', 'Coordenadora', 'Atendente'])
def obter_historico_prontuario(paciente_id):
    """
    Recupera a linha do tempo e o histórico clínico de evolução do prontuário
    ---
    tags:
      - Prontuário & Triagem
    summary: Obtém histórico do prontuário da paciente
    security:
      - Bearer: []
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
    responses:
      200:
        description: Histórico de prontuário retornado com sucesso
      500:
        description: Tratamento interno gracioso de erro
    """
    try:
        paciente = Paciente.query.get(paciente_id)
        if not paciente:
            return jsonify({'paciente': '', 'cpf': '', 'historico_clinico': []}), 200
        
        historico = ProntuarioItem.query.filter_by(paciente_id=paciente.id)\
                                        .order_by(ProntuarioItem.data_registro.desc()).all()
        
        dados_historico = []
        for item in historico:
            prof_nome = "Profissional não identificado"
            try:
                if getattr(item, 'profissional', None) and getattr(item.profissional, 'nome', None):
                    prof_nome = item.profissional.nome
            except Exception:
                pass

            dados_historico.append({
                'id': item.id,
                'data_registro': item.data_registro.isoformat() if item.data_registro else None,
                # ===== NOVOS CAMPOS =====
                'data_atendimento': item.data_atendimento.isoformat() if item.data_atendimento else None,
                'paciente_oncologico': item.paciente_oncologico,
                'descricao_clinica': item.descricao_clinica or '',
                'dados_dinamicos': item.dados_dinamicos or {},
                'profissional_nome': prof_nome,
                'procedimentos': [{
                    'id': p.id,
                    'nome': p.nome,
                    'categoria': p.categoria
                } for p in (item.procedimentos or [])]
            })

        return jsonify({
            'paciente': paciente.nome,
            'cpf': paciente.cpf,
            'historico_clinico': dados_historico
        }), 200
    except Exception as e:
        print(f"[ERRO PRONTUARIO]: {str(e)}")
        return jsonify({'paciente': '', 'cpf': '', 'historico_clinico': [], 'error': str(e)}), 200


@pacientes_bp.route('/<int:paciente_id>/preventivos', methods=['POST'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Enfermeira', 'Coordenadora'])
def registrar_preventivo(paciente_id):
    """
    Registra um resultado de exame citopatológico / preventivo e garante a contabilização
    do procedimento 'Exame Citopatológico / Papanicolau' na Síntese Numérica.
    ---
    tags:
      - Preventivos (Citopatológico)
    summary: Registra laudo de exame preventivo
    security:
      - Bearer: []
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
      - in: body
        name: body
        required: true
        schema:
          type: object
          properties:
            epitelio_representado:
              type: string
              example: "Escamoso"
            microbiologia:
              type: string
              example: "Flora mista"
            resultado:
              type: string
              example: "Dentro dos limites da normalidade"
            conduta:
              type: string
              example: "Repetir exame em 1 ano"
    responses:
      201:
        description: Preventivo registrado com sucesso
      401:
        description: Token JWT ausente ou inválido
      403:
        description: Perfil sem permissão
      404:
        description: Paciente não encontrado
      500:
        description: Erro na gravação
    """
    paciente = Paciente.query.get(paciente_id)
    if not paciente:
        return jsonify({'msg': f'Paciente com ID {paciente_id} não foi encontrada.'}), 404

    usuario_id = _extrair_usuario_id()
    dados = request.get_json() or {}
    
    novo_preventivo = ExamePreventivo(
        paciente_id=paciente.id,
        epitelio_representado=dados.get('epitelio_representado'),
        microbiologia=dados.get('microbiologia'),
        resultado=dados.get('resultado'),
        conduta=dados.get('conduta'),
        profissional_id=usuario_id,
        data_registro=datetime.now()
    )

    # Sincronização automática com a tabela de procedimentos para os relatórios:
    # Busca o procedimento de Preventivo/Papanicolau no cadastro
    proc_papanicolau = Procedimento.query.filter(
        (Procedimento.nome.ilike('%papanicolau%')) | (Procedimento.nome.ilike('%preventivo%'))
    ).first()

    if proc_papanicolau:
        # Cria a evolução correspondente no prontuário se não foi lançada separadamente
        evolucao_preventivo = ProntuarioItem(
            paciente_id=paciente.id,
            descricao_clinica=f"Laudo de Exame Citopatológico/Preventivo registrado. Conduta: {dados.get('conduta', 'Não informada')}",
            profissional_id=usuario_id,
            data_registro=datetime.now(),
            # ===== NOVOS CAMPOS =====
            data_atendimento=datetime.now().date(),  # Usa data atual como referência
            paciente_oncologico=False  # Preventivo padrão não é oncológico
        )
        evolucao_preventivo.procedimentos.append(proc_papanicolau)
        db.session.add(evolucao_preventivo)
    
    try:
        db.session.add(novo_preventivo)
        db.session.commit()
        return jsonify({'msg': 'Resultado de preventivo registrado e vinculado ao prontuário com sucesso!'}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'msg': 'Falha ao salvar exame preventivo.', 'error': str(e)}), 500


@pacientes_bp.route('/<int:paciente_id>/preventivos', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Enfermeira', 'Coordenadora', 'Atendente'])
def listar_preventivos(paciente_id):
    """
    Lista todos os laudos de exames preventivos já realizados pela paciente
    ---
    tags:
      - Preventivos (Citopatológico)
    summary: Lista exames preventivos da paciente
    security:
      - Bearer: []
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
    responses:
      200:
        description: Lista de exames preventivos recuperada com sucesso
      500:
        description: Erro interno ao carregar preventivos
    """
    try:
        paciente = Paciente.query.get(paciente_id)
        if not paciente:
            return jsonify([]), 200

        preventivos = ExamePreventivo.query.filter_by(paciente_id=paciente.id)\
                                           .order_by(ExamePreventivo.data_registro.desc()).all()
        
        payload = []
        for prev in preventivos:
            prof_nome = "Profissional não identificado"
            try:
                if getattr(prev, 'profissional', None) and getattr(prev.profissional, 'nome', None):
                    prof_nome = prev.profissional.nome
            except Exception:
                pass

            payload.append({
                'id': prev.id,
                'data_registro': prev.data_registro.isoformat() if prev.data_registro else None,
                'epitelio_representado': prev.epitelio_representado,
                'microbiologia': prev.microbiologia,
                'resultado': prev.resultado,
                'conduta': prev.conduta,
                'profissional_nome': prof_nome
            })
            
        return jsonify(payload), 200
    except Exception as e:
        return jsonify({'msg': 'Erro interno ao carregar exames preventivos.', 'error': str(e)}), 500


@pacientes_bp.route('/<int:paciente_id>/prontuario/<int:item_id>', methods=['PUT'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Enfermeira', 'Coordenadora'])
def atualizar_item_prontuario(paciente_id, item_id):
    """
    Permite atualizar uma evolução clínica existente e redefinir os procedimentos vinculados a ela.
    ---
    tags:
      - Prontuário & Triagem
    summary: Atualiza evolução e vinculação de procedimentos de um prontuário existente
    security:
      - Bearer: []
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
      - name: item_id
        in: path
        type: integer
        required: true
      - in: body
        name: body
        required: true
        schema:
          type: object
          properties:
            descricao_clinica:
              type: string
            dados_dinamicos:
              type: object
            procedimentos_ids:
              type: array
              items:
                type: integer
            # ===== NOVOS CAMPOS =====
            data_atendimento:
              type: string
              format: date
            paciente_oncologico:
              type: boolean
    responses:
      200:
        description: Prontuário atualizado com sucesso
      401:
        description: Token JWT ausente ou inválido
      403:
        description: Perfil sem permissão
      404:
        description: Registro não encontrado
      500:
        description: Erro na atualização
    """
    item = ProntuarioItem.query.filter_by(id=item_id, paciente_id=paciente_id).first()
    if not item:
        return jsonify({'msg': f'Registro de prontuário ID {item_id} não encontrado para este paciente.'}), 404

    dados = request.get_json() or {}

    try:
        if 'descricao_clinica' in dados and dados['descricao_clinica']:
            item.descricao_clinica = dados['descricao_clinica'].strip()

        if 'dados_dinamicos' in dados:
            item.dados_dinamicos = dados['dados_dinamicos']

        # ===== NOVOS CAMPOS =====
        if 'data_atendimento' in dados and dados['data_atendimento']:
            data_atendimento = _parse_data(dados['data_atendimento'])
            if data_atendimento:
                item.data_atendimento = data_atendimento
        
        if 'paciente_oncologico' in dados:
            item.paciente_oncologico = bool(dados['paciente_oncologico'])

        # Atualização/Substituição dos procedimentos vinculados
        if 'procedimentos_ids' in dados and isinstance(dados['procedimentos_ids'], list):
            ids_validos = [p_id for p_id in dados['procedimentos_ids'] if isinstance(p_id, int)]
            procedimentos_novos = Procedimento.query.filter(Procedimento.id.in_(ids_validos)).all()
            
            # Limpa a lista atual e substitui pelos novos selecionados
            item.procedimentos.clear()
            item.procedimentos.extend(procedimentos_novos)

        db.session.commit()
        return jsonify({
            'success': True,
            'msg': 'Prontuário e procedimentos atualizados com sucesso!',
            'item': {
                'id': item.id,
                'descricao_clinica': item.descricao_clinica,
                # ===== NOVOS CAMPOS =====
                'data_atendimento': item.data_atendimento.isoformat() if item.data_atendimento else None,
                'paciente_oncologico': item.paciente_oncologico,
                'procedimentos': [{'id': p.id, 'nome': p.nome} for p in item.procedimentos]
            }
        }), 200
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO ATUALIZAR PRONTUARIO]: {str(e)}")
        return jsonify({'msg': 'Erro ao atualizar prontuário.', 'error': str(e)}), 500