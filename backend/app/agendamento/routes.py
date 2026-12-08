"""
Module: app.agendamento.routes
Description: Endpoints de Gestão de Agendamentos, Fila Diária e Administração Completa de Especialidades.
"""

from datetime import datetime, timezone, date, time, timedelta
from flask import jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy import or_

from app.agendamento import agendamentos_bp
from app.agendamento.models import Agendamento, Especialidade, DisponibilidadeAgenda
from app.pacientes.models import Paciente
from app.auth.models import Usuario, Perfil, Profissional
from app.utils.decoradores import requer_perfil_db
from app.extensions import db


# =============================================================================
# FUNÇÃO AUXILIAR
# =============================================================================

def _extrair_usuario_id():
    """Extrai e garante o ID numérico do usuário a partir do token JWT."""
    identity = get_jwt_identity()
    if isinstance(identity, dict):
        return int(identity.get('id', identity.get('usuario_id', 0)))
    return int(identity)


def _sincronizar_especialistas(especialidade, dados):
    """Atualiza vínculos N:N quando especialista_ids foi enviado no payload."""
    if 'especialista_ids' not in dados:
        return

    ids = dados.get('especialista_ids') or []
    if not isinstance(ids, list):
        raise ValueError('especialista_ids deve ser uma lista de IDs.')

    try:
        ids = list(dict.fromkeys(int(item) for item in ids))
    except (TypeError, ValueError):
        raise ValueError('especialista_ids deve conter apenas números inteiros.')

    if not ids:
        especialidade.especialistas = []
        return

    profissionais = (
        Usuario.query
        .outerjoin(Usuario.perfil)
        .outerjoin(Usuario.profissional)
        .filter(
            Usuario.id.in_(ids),
            Usuario.ativo.is_(True),
            or_(
                Perfil.nome.in_(['Coordenadora', 'Enfermeira']),
                Profissional.id.isnot(None),
            ),
        )
        .all()
    )
    encontrados = {item.id for item in profissionais}
    ausentes = sorted(set(ids) - encontrados)
    if ausentes:
        raise ValueError('Uma ou mais profissionais são inválidas, inativas ou não possuem perfil elegível.')

    especialidade.especialistas = profissionais


def _serializar_especialidade(especialidade):
    return {
        'id': especialidade.id,
        'nome': especialidade.nome,
        'area_atuacao': especialidade.area_atuacao,
        'descricao_preparo': especialidade.descricao_preparo or '',
        'recorrente': especialidade.recorrente,
        'intervalo_meses': especialidade.intervalo_meses,
        'ativo': especialidade.ativo,
        'ordem_exibicao': getattr(especialidade, 'ordem_exibicao', 0),
        'especialistas': [
            {'id': profissional.id, 'nome': profissional.nome, 'perfil': profissional.perfil.nome if profissional.perfil else None}
            for profissional in especialidade.especialistas
            if getattr(profissional, 'ativo', True)
        ]
    }


# =============================================================================
# ENDPOINTS: GESTÃO ADMINISTRATIVA DE ESPECIALIDADES
# =============================================================================

@agendamentos_bp.route('/especialidades', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def listar_especialidades():
    """
    Listar Especialidades Cadastradas
    ---
    tags:
      - Gestão de Especialidades
    summary: Retorna a lista de especialidades de saúde ordenadas.
    description: Retorna especialidades cadastradas no sistema. Por padrão retorna apenas ativas, mas permite incluir inativas via query parameter.
    security:
      - BearerAuth: []
    parameters:
      - name: incluir_inativos
        in: query
        type: boolean
        required: false
        description: Se 'true', inclui especialidades desativadas no resultado.
        default: false
    responses:
      200:
        description: Lista de especialidades recuperada com sucesso.
      401:
        description: Token JWT ausente ou inválido.
      403:
        description: Perfil não possui permissão para acessar este recurso.
      500:
        description: Erro interno no servidor.
    """
    try:
        incluir_inativos = request.args.get('incluir_inativos', 'false').lower() == 'true'
        
        query = Especialidade.query
        if not incluir_inativos:
            query = query.filter_by(ativo=True)
            
        especialidades = query.order_by(Especialidade.ordem_exibicao.asc(), Especialidade.nome.asc()).all()
        
        return jsonify([_serializar_especialidade(esp) for esp in especialidades]), 200
    except Exception as e:
        print(f"[ERRO LISTAR ESPECIALIDADES]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao carregar especialidades.', 'error': str(e)}), 500


@agendamentos_bp.route('/especialidades', methods=['POST'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def cadastrar_especialidade():
    """
    Cadastrar Nova Especialidade
    ---
    tags:
      - Gestão de Especialidades
    summary: Registra uma nova especialidade médica ou multidisciplinar.
    security:
      - BearerAuth: []
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - nome
            - area_atuacao
          properties:
            nome:
              type: string
              example: "Ginecologia Geral"
            area_atuacao:
              type: string
              example: "Medicina"
            descricao_preparo:
              type: string
              example: "Bexiga cheia para realização de ultrassom transvaginal."
            recorrente:
              type: boolean
              example: true
            intervalo_meses:
              type: integer
              example: 12
            ordem_exibicao:
              type: integer
              example: 1
    responses:
      201:
        description: Especialidade cadastrada com sucesso.
      400:
        description: Dados inválidos ou nome de especialidade duplicado.
      401:
        description: Token JWT ausente ou inválido.
      403:
        description: Perfil sem permissão.
      500:
        description: Erro na gravação.
    """
    dados = request.get_json() or {}
    nome = (dados.get('nome') or '').strip()
    area_atuacao = (dados.get('area_atuacao') or '').strip()

    if not nome or not area_atuacao:
        return jsonify({'msg': 'Nome e Área de Atuação são campos obrigatórios.'}), 400

    if Especialidade.query.filter_by(nome=nome).first():
        return jsonify({'msg': f'Já existe uma especialidade cadastrada como "{nome}".'}), 400

    nova_esp = Especialidade(
        nome=nome,
        area_atuacao=area_atuacao,
        descricao_preparo=dados.get('descricao_preparo'),
        recorrente=bool(dados.get('recorrente', False)),
        intervalo_meses=dados.get('intervalo_meses'),
        ativo=True,
        ordem_exibicao=int(dados.get('ordem_exibicao', 0))
    )

    try:
        db.session.add(nova_esp)
        db.session.flush()
        _sincronizar_especialistas(nova_esp, dados)
        db.session.commit()
        return jsonify(_serializar_especialidade(nova_esp)), 201
    except ValueError as e:
        db.session.rollback()
        return jsonify({'msg': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO CADASTRAR ESPECIALIDADE]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao cadastrar especialidade.', 'error': str(e)}), 500


@agendamentos_bp.route('/especialidades/<int:id>', methods=['PUT'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def atualizar_especialidade(id):
    """
    Atualizar Dados / Alternar Status de Especialidade
    ---
    tags:
      - Gestão de Especialidades
    summary: Edita os campos de uma especialidade ou altera seu status (Ativo/Inativo).
    security:
      - BearerAuth: []
    parameters:
      - name: id
        in: path
        type: integer
        required: true
        description: ID único da especialidade.
      - in: body
        name: body
        required: true
        schema:
          type: object
          properties:
            nome:
              type: string
            area_atuacao:
              type: string
            descricao_preparo:
              type: string
            recorrente:
              type: boolean
            intervalo_meses:
              type: integer
            ativo:
              type: boolean
            ordem_exibicao:
              type: integer
    responses:
      200:
        description: Especialidade atualizada com sucesso.
      400:
        description: Conflito de nome duplicado ou dados inválidos.
      404:
        description: Especialidade não encontrada.
      500:
        description: Erro na atualização.
    """
    esp = Especialidade.query.get(id)
    if not esp:
        return jsonify({'msg': f'Especialidade ID {id} não encontrada.'}), 404

    dados = request.get_json() or {}

    try:
        if 'nome' in dados and dados['nome']:
            nome_novo = dados['nome'].strip()
            existente = Especialidade.query.filter_by(nome=nome_novo).first()
            if existente and existente.id != esp.id:
                return jsonify({'msg': 'Já existe outra especialidade cadastrada com este nome.'}), 400
            esp.nome = nome_novo

        if 'area_atuacao' in dados and dados['area_atuacao']:
            esp.area_atuacao = dados['area_atuacao'].strip()

        if 'descricao_preparo' in dados:
            esp.descricao_preparo = dados['descricao_preparo']

        if 'recorrente' in dados:
            esp.recorrente = bool(dados['recorrente'])

        if 'intervalo_meses' in dados:
            esp.intervalo_meses = dados['intervalo_meses']

        if 'ativo' in dados:
            esp.ativo = bool(dados['ativo'])

        if 'ordem_exibicao' in dados:
            esp.ordem_exibicao = int(dados['ordem_exibicao'])

        _sincronizar_especialistas(esp, dados)
        db.session.commit()
        return jsonify(_serializar_especialidade(esp)), 200
    except ValueError as e:
        db.session.rollback()
        return jsonify({'msg': str(e)}), 400
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO ATUALIZAR ESPECIALIDADE]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao atualizar especialidade.', 'error': str(e)}), 500


@agendamentos_bp.route('/especialidades/reordenar', methods=['PUT'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def reordenar_especialidades():
    """
    Reordenar Especialidades em Lote
    ---
    tags:
      - Gestão de Especialidades
    summary: Atualiza a ordem de exibição de múltiplas especialidades simultaneamente.
    security:
      - BearerAuth: []
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - ordem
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
        description: Ordem atualizada com sucesso.
      400:
        description: Formato de payload inválido.
      500:
        description: Erro na gravação.
    """
    dados = request.get_json() or {}
    lista_ordem = dados.get('ordem', [])

    if not isinstance(lista_ordem, list):
        return jsonify({'msg': 'O parâmetro "ordem" deve ser uma lista de objetos.'}), 400

    try:
        for item in lista_ordem:
            esp_id = item.get('id')
            nova_ordem = item.get('ordem_exibicao')
            if esp_id is not None and nova_ordem is not None:
                esp = Especialidade.query.get(esp_id)
                if esp:
                    esp.ordem_exibicao = int(nova_ordem)

        db.session.commit()
        return jsonify({'success': True, 'msg': 'Ordem das especialidades atualizada com sucesso!'}), 200
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO REORDENAR ESPECIALIDADES]: {str(e)}")
        return jsonify({'msg': 'Erro interno ao reordenar especialidades.', 'error': str(e)}), 500


# =============================================================================
# ENDPOINTS: OPERAÇÃO DE AGENDAMENTOS E FILA DIÁRIA
# =============================================================================

@agendamentos_bp.route('', methods=['GET'], strict_slashes=False)
@agendamentos_bp.route('/', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def listar_agendamentos():
    """
    Listar Agendamentos Gerais
    ---
    tags:
      - Agendamentos
    summary: Retorna todos os agendamentos cadastrados (com suporte a filtro por data ou pré-cadastro).
    description: >
      Retorna a listagem de agendamentos. Se o parâmetro 'data' for fornecido na query string,
      a rota delege para a exibição da Fila Diária.
    security:
      - BearerAuth: []
    parameters:
      - name: apenas_pre_cadastro
        in: query
        type: boolean
        required: false
        description: Se 'true', filtra apenas os agendamentos de assistidas com cadastro parcial.
        default: false
      - name: data
        in: query
        type: string
        required: false
        description: Filtra por uma data específica no formato YYYY-MM-DD (Fila Diária).
        example: "2026-08-07"
    responses:
      200:
        description: Lista de agendamentos recuperada com sucesso.
      401:
        description: Token JWT ausente ou inválido.
      500:
        description: Erro interno no servidor.
    """
    if request.args.get('data'):
        return listar_agendamentos_por_data()

    try:
        query = db.session.query(Agendamento).join(Paciente)
        
        apenas_pre = request.args.get('apenas_pre_cadastro', 'false').lower() == 'true'
        if apenas_pre:
            query = query.filter(Paciente.cadastro_parcial == True)
            
        agendamentos = query.order_by(Agendamento.data.asc(), Agendamento.horario.asc()).all()
        
        payload = []
        for ag in agendamentos:
            payload.append({
                'id': ag.id,
                'data': ag.data.strftime('%Y-%m-%d') if hasattr(ag.data, 'strftime') else str(ag.data),
                'horario': ag.horario,
                'status': ag.status,
                'paciente': {
                    'id': ag.paciente.id,
                    'nome': ag.paciente.nome,
                    'cpf': ag.paciente.cpf,
                    'telefone': getattr(ag.paciente, 'telefone', 'Sem contato'),
                    'cadastro_parcial': getattr(ag.paciente, 'cadastro_parcial', False)
                },
                'especialidade': {
                    'id': ag.especialidade.id,
                    'nome': ag.especialidade.nome,
                    'area_atuacao': ag.especialidade.area_atuacao
                } if ag.especialidade else None
            })
            
        return jsonify(payload), 200
    except Exception as e:
        print(f"[ERRO LISTAR AGENDAMENTOS]: {str(e)}")
        return jsonify({'msg': 'Erro ao buscar agendamentos.', 'error': str(e)}), 500


@agendamentos_bp.route('', methods=['POST'], strict_slashes=False)
@agendamentos_bp.route('/', methods=['POST'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def criar_agendamento():
    """
    Registrar Novo Agendamento
    ---
    tags:
      - Agendamentos
    summary: Cria uma nova alocação de consulta para uma assistida.
    security:
      - BearerAuth: []
    parameters:
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - paciente_id
            - especialidade_id
            - data
            - horario
          properties:
            profissional_id:
              type: integer
              nullable: true
              description: ID da profissional selecionada. Pode ser omitido apenas quando existir um único candidato disponível.
              example: 7
            paciente_id:
              type: integer
              example: 105
            especialidade_id:
              type: integer
              example: 2
            data:
              type: string
              format: date
              example: "2026-08-10"
            horario:
              type: string
              example: "14:30"
    responses:
      201:
        description: Agendamento registrado com sucesso.
      400:
        description: Campos obrigatórios ausentes ou data inválida.
      401:
        description: Falha na identificação do usuário operador.
      404:
        description: Paciente ou Especialidade não encontrada.
      409:
        description: Profissional indisponível, horário sem vagas ou múltiplos candidatos sem seleção explícita.
      500:
        description: Erro ao gravar agendamento.
    """
    dados = request.get_json() or {}
    
    paciente_id = dados.get('paciente_id')
    especialidade_id = dados.get('especialidade_id')
    profissional_id = dados.get('profissional_id')
    data_str = dados.get('data')
    horario = dados.get('horario')
    
    if not all([paciente_id, especialidade_id, data_str, horario]):
        return jsonify({'msg': 'Campos obrigatórios ausentes.'}), 400

    try:
        horario_obj = _parse_hhmm(horario, 'horario')
        horario = horario_obj.strftime('%H:%M')
    except ValueError as exc:
        return jsonify({'msg': str(exc)}), 400
        
    paciente = Paciente.query.filter_by(id=paciente_id).first()
    if not paciente:
        return jsonify({'msg': 'Paciente não localizada no sistema.'}), 404
        
    especialidade = Especialidade.query.filter_by(id=especialidade_id, ativo=True).first()
    if not especialidade:
        return jsonify({'msg': 'Especialidade inválida ou desativada.'}), 404
        
    try:
        data_obj = datetime.strptime(data_str, '%Y-%m-%d').date()
    except ValueError:
        return jsonify({'msg': 'Formato de data inválido. Use AAAA-MM-DD.'}), 400

    if profissional_id not in (None, ''):
        try:
            profissional_id = int(profissional_id)
        except (TypeError, ValueError):
            return jsonify({'msg': 'profissional_id deve ser um número inteiro.'}), 400

        profissional = Usuario.query.filter(
            Usuario.id == profissional_id,
            Usuario.ativo.is_(True),
            Usuario.especialidades_vinculadas.any(id=especialidade.id),
        ).first()
        if not profissional:
            return jsonify({'msg': 'Profissional inexistente, inativa ou não vinculada à especialidade.'}), 400
    else:
        candidatos = _profissionais_disponiveis_no_slot(especialidade.id, data_obj, horario)
        if len(candidatos) != 1:
            if not candidatos:
                return jsonify({'msg': 'Não existe profissional disponível para este horário.'}), 409
            return jsonify({
                'msg': 'Selecione a profissional para concluir o agendamento.',
                'profissional_ids': candidatos,
            }), 400
        profissional_id = candidatos[0]
        profissional = Usuario.query.get(profissional_id)

    regras_slot = _regras_disponiveis_no_slot(
        especialidade.id, profissional_id, data_obj, horario
    )
    if not regras_slot:
        return jsonify({'msg': 'O horário não está disponível para a profissional selecionada.'}), 409

    limite_vagas = max(regra.limite_vagas for regra in regras_slot)
    ocupados = Agendamento.query.filter(
        Agendamento.profissional_id == profissional_id,
        Agendamento.especialidade_id == especialidade.id,
        Agendamento.data == data_obj,
        Agendamento.horario == horario,
        Agendamento.status.notin_(['cancelado', 'faltou']),
    ).count()
    if ocupados >= limite_vagas:
        return jsonify({'msg': 'O horário selecionado não possui mais vagas.'}), 409

    usuario_id = _extrair_usuario_id()
    criador = Usuario.query.get(usuario_id)
    
    if not criador:
        return jsonify({'msg': 'Usuário criador não localizado.'}), 401
        
    novo_agendamento = Agendamento(
        paciente_id=paciente.id,
        especialidade_id=especialidade.id,
        profissional_id=profissional_id,
        data=data_obj,
        horario=horario,
        status='confirmado',
        criado_por=criador.id
    )
    
    try:
        db.session.add(novo_agendamento)
        db.session.commit()
        return jsonify({
            'msg': 'Agendamento registrado com sucesso!',
            'id': novo_agendamento.id
        }), 201
    except Exception as e:
        db.session.rollback()
        print(f"[ERRO CRIAR AGENDAMENTO]: {str(e)}")
        return jsonify({'msg': 'Erro ao salvar agendamento.', 'error': str(e)}), 500


@agendamentos_bp.route('/<int:id>/status', methods=['PATCH'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def atualizar_status_agendamento(id):
    """
    Atualizar Status de um Agendamento
    ---
    tags:
      - Agendamentos
    summary: "Altera o estado do agendamento (ex: de 'confirmado' para 'em_atendimento' ou 'realizado')."
    security:
      - BearerAuth: []
    parameters:
      - name: id
        in: path
        type: integer
        required: true
        example: 101
      - in: body
        name: body
        required: true
        schema:
          type: object
          required:
            - status
          properties:
            status:
              type: string
              enum: [confirmado, em_atendimento, realizado, faltou, cancelado]
              example: "em_atendimento"
    responses:
      200:
        description: Status atualizado com sucesso.
      400:
        description: Status fornecido é inválido.
      404:
        description: Agendamento não encontrado.
      500:
        description: Erro na atualização.
    """
    dados = request.get_json() or {}
    novo_status = dados.get('status')
    
    status_permitidos = ['confirmado', 'em_atendimento', 'realizado', 'faltou', 'cancelado']
    if novo_status not in status_permitidos:
        return jsonify({'erro': f'Status inválido. Use um destes: {status_permitidos}'}), 400
        
    agendamento = Agendamento.query.get(id)
    if not agendamento:
        return jsonify({'erro': 'Agendamento não encontrado.'}), 404
        
    try:
        agendamento.status = novo_status
        db.session.commit()
        return jsonify({
            'mensagem': 'Status atualizado com sucesso!',
            'agendamento': {
                'id': agendamento.id,
                'status': agendamento.status
            }
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'erro': 'Erro ao atualizar o status.', 'detalhes': str(e)}), 500


def listar_agendamentos_por_data():
    """Controlador interno auxiliar para buscar a fila diária por data."""
    data_str = request.args.get('data')
    
    if not data_str or data_str == 'undefined':
        data_busca = datetime.now().date()
    else:
        try:
            data_busca = datetime.strptime(data_str, "%Y-%m-%d").date()
        except ValueError:
            return jsonify({'erro': 'Formato de data inválido. Use AAAA-MM-DD.'}), 400

    try:
        agendamentos = Agendamento.query.filter_by(data=data_busca)\
            .order_by(Agendamento.horario.asc())\
            .all()
        
        fila_diaria = []
        for ag in agendamentos:
            paciente = ag.paciente
            especialidade = ag.especialidade
            
            fila_diaria.append({
                'id': ag.id,
                'data': ag.data.strftime('%Y-%m-%d') if hasattr(ag.data, 'strftime') else str(ag.data),
                'horario': ag.horario,
                'status': ag.status,
                'paciente': {
                    'id': paciente.id if paciente else ag.paciente_id,
                    'nome': paciente.nome if paciente else "Paciente Não Identificada",
                    'cpf': paciente.cpf if paciente else "N/D",
                    'telefone': getattr(paciente, 'telefone', 'Sem contato') if paciente else "N/D",
                    'cadastro_parcial': getattr(paciente, 'cadastro_parcial', False) if paciente else False
                } if paciente else None,
                'especialidade': {
                    'id': especialidade.id if especialidade else None,
                    'nome': especialidade.nome if especialidade else "Especialidade Geral",
                    'area_atuacao': getattr(especialidade, 'area_atuacao', 'N/D') if especialidade else "N/D"
                } if especialidade else None
            })
            
        return jsonify(fila_diaria), 200

    except Exception as e:
        return jsonify({'erro': 'Erro ao buscar fila no banco de dados.', 'detalhes': str(e)}), 500


@agendamentos_bp.route('/profissionais', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def listar_profissionais_agenda():
    """Lista profissionais elegíveis para administração de agenda."""
    especialidade_id = request.args.get('especialidade_id', type=int)
    apenas_ativos = request.args.get('ativo', 'true').lower() != 'false'

    query = (
        Usuario.query
        .outerjoin(Usuario.perfil)
        .outerjoin(Usuario.profissional)
        .filter(
            or_(
                Perfil.nome.in_(['Coordenadora', 'Enfermeira']),
                Profissional.id.isnot(None),
            )
        )
    )
    if apenas_ativos:
        query = query.filter(Usuario.ativo.is_(True))
    if especialidade_id:
        query = query.filter(Usuario.especialidades_vinculadas.any(id=especialidade_id))

    usuarios = query.order_by(Usuario.nome.asc()).all()
    payload = []
    for usuario in usuarios:
        ativo = getattr(usuario, 'ativo', True)
        payload.append({
            'id': usuario.id,
            'nome': usuario.nome,
            'perfil': usuario.perfil.nome if usuario.perfil else None,
            'ativo': ativo,
            'especialidades': [
                {'id': esp.id, 'nome': esp.nome}
                for esp in usuario.especialidades_vinculadas
                if getattr(esp, 'ativo', True)
            ]
        })
    return jsonify(payload), 200


def _parse_iso_date(value, field_name, required=False):
    if value in (None, ''):
        if required:
            raise ValueError(f'O campo "{field_name}" é obrigatório.')
        return None
    try:
        return datetime.strptime(str(value), '%Y-%m-%d').date()
    except (TypeError, ValueError):
        raise ValueError(f'O campo "{field_name}" deve usar o formato AAAA-MM-DD.')


def _parse_hhmm(value, field_name, required=True):
    if value in (None, ''):
        if required:
            raise ValueError(f'O campo "{field_name}" é obrigatório.')
        return None
    try:
        parsed = datetime.strptime(str(value), '%H:%M').time()
    except (TypeError, ValueError):
        raise ValueError(f'O campo "{field_name}" deve usar o formato HH:MM.')
    return parsed


def _minutes(value):
    return value.hour * 60 + value.minute


def _bool_value(value, default=False):
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    return str(value).lower() in ('1', 'true', 't', 'yes', 'sim')


def _serializar_disponibilidade(item):
    return {
        'id': item.id,
        'especialidade_id': item.especialidade_id,
        'especialidade': ({
            'id': item.especialidade.id,
            'nome': item.especialidade.nome,
            'area_atuacao': item.especialidade.area_atuacao
        } if item.especialidade else None),
        'profissional_id': item.profissional_id,
        'profissional': ({
            'id': item.profissional.id,
            'nome': item.profissional.nome,
            'perfil': item.profissional.perfil.nome if item.profissional.perfil else None
        } if item.profissional else None),
        'tipo': item.tipo,
        'dia_semana': item.dia_semana,
        'data_especifica': item.data_especifica.isoformat() if item.data_especifica else None,
        'hora_inicio': item.hora_inicio,
        'hora_fim': item.hora_fim,
        'duracao_minutos': item.duracao_minutos,
        'intervalo_minutos': item.intervalo_minutos,
        'limite_vagas': item.limite_vagas,
        'vigencia_inicio': item.vigencia_inicio.isoformat() if item.vigencia_inicio else None,
        'vigencia_fim': item.vigencia_fim.isoformat() if item.vigencia_fim else None,
        'local_atendimento': item.local_atendimento,
        'observacoes': item.observacoes,
        'ativo': item.ativo,
        'criado_por_id': item.criado_por_id,
        'criado_em': item.criado_em.isoformat() if item.criado_em else None,
        'atualizado_em': item.atualizado_em.isoformat() if item.atualizado_em else None
    }


def _normalizar_disponibilidade(dados, existente=None):
    fonte = {}
    if existente:
        fonte = {
            'especialidade_id': existente.especialidade_id,
            'profissional_id': existente.profissional_id,
            'tipo': existente.tipo,
            'dia_semana': existente.dia_semana,
            'data_especifica': existente.data_especifica.isoformat() if existente.data_especifica else None,
            'hora_inicio': existente.hora_inicio,
            'hora_fim': existente.hora_fim,
            'duracao_minutos': existente.duracao_minutos,
            'intervalo_minutos': existente.intervalo_minutos,
            'limite_vagas': existente.limite_vagas,
            'vigencia_inicio': existente.vigencia_inicio.isoformat() if existente.vigencia_inicio else None,
            'vigencia_fim': existente.vigencia_fim.isoformat() if existente.vigencia_fim else None,
            'local_atendimento': existente.local_atendimento,
            'observacoes': existente.observacoes,
            'ativo': existente.ativo
        }
    fonte.update(dados or {})

    tipo = str(fonte.get('tipo', 'recorrente')).strip().lower()
    if tipo not in ('recorrente', 'data_especifica', 'bloqueio'):
        raise ValueError('O campo "tipo" deve ser recorrente, data_especifica ou bloqueio.')

    try:
        profissional_id = int(fonte.get('profissional_id'))
    except (TypeError, ValueError):
        raise ValueError('O campo "profissional_id" deve ser numérico.')

    especialidade_id = fonte.get('especialidade_id')
    if especialidade_id in ('', None):
        especialidade_id = None
    else:
        try:
            especialidade_id = int(especialidade_id)
        except (TypeError, ValueError):
            raise ValueError('O campo "especialidade_id" deve ser numérico.')

    if tipo != 'bloqueio' and especialidade_id is None:
        raise ValueError('Especialidade é obrigatória para uma disponibilidade.')

    dia_semana = fonte.get('dia_semana')
    data_especifica = _parse_iso_date(fonte.get('data_especifica'), 'data_especifica', tipo != 'recorrente')
    if tipo == 'recorrente':
        if dia_semana in (None, ''):
            raise ValueError('dia_semana é obrigatório para uma regra recorrente.')
        try:
            dia_semana = int(dia_semana)
        except (TypeError, ValueError):
            raise ValueError('dia_semana deve ser um número entre 0 e 6.')
        if dia_semana < 0 or dia_semana > 6:
            raise ValueError('dia_semana deve ser um número entre 0 e 6.')
        data_especifica = None
    else:
        dia_semana = None

    hora_inicio = _parse_hhmm(fonte.get('hora_inicio'), 'hora_inicio')
    hora_fim = _parse_hhmm(fonte.get('hora_fim'), 'hora_fim')
    if _minutes(hora_inicio) >= _minutes(hora_fim):
        raise ValueError('hora_inicio deve ser anterior a hora_fim.')

    try:
        duracao = int(fonte.get('duracao_minutos', 30))
        intervalo = int(fonte.get('intervalo_minutos', 0))
        limite = int(fonte.get('limite_vagas', 1))
    except (TypeError, ValueError):
        raise ValueError('Duração, intervalo e limite de vagas devem ser números inteiros.')
    if duracao <= 0 or intervalo < 0 or limite <= 0:
        raise ValueError('Duração e limite devem ser positivos; intervalo não pode ser negativo.')

    vigencia_inicio = _parse_iso_date(fonte.get('vigencia_inicio'), 'vigencia_inicio')
    vigencia_fim = _parse_iso_date(fonte.get('vigencia_fim'), 'vigencia_fim')
    if vigencia_inicio and vigencia_fim and vigencia_inicio > vigencia_fim:
        raise ValueError('vigencia_inicio deve ser anterior ou igual a vigencia_fim.')
    if tipo == 'data_especifica' and vigencia_inicio and data_especifica < vigencia_inicio:
        raise ValueError('data_especifica está fora da vigência informada.')
    if tipo == 'data_especifica' and vigencia_fim and data_especifica > vigencia_fim:
        raise ValueError('data_especifica está fora da vigência informada.')

    return {
        'especialidade_id': especialidade_id,
        'profissional_id': profissional_id,
        'tipo': tipo,
        'dia_semana': dia_semana,
        'data_especifica': data_especifica,
        'hora_inicio': hora_inicio.strftime('%H:%M'),
        'hora_fim': hora_fim.strftime('%H:%M'),
        'duracao_minutos': duracao,
        'intervalo_minutos': intervalo,
        'limite_vagas': limite,
        'vigencia_inicio': vigencia_inicio,
        'vigencia_fim': vigencia_fim,
        'local_atendimento': (fonte.get('local_atendimento') or '').strip() or None,
        'observacoes': (fonte.get('observacoes') or '').strip() or None,
        'ativo': _bool_value(fonte.get('ativo'), True)
    }


def _escopo_datas_colide(a, b):
    if a.tipo == 'recorrente' and b.tipo == 'recorrente':
        return a.dia_semana == b.dia_semana and _vigencias_colidem(a, b)
    if a.tipo == 'data_especifica' and b.tipo == 'data_especifica':
        return a.data_especifica == b.data_especifica
    recorrente, especifica = (a, b) if a.tipo == 'recorrente' else (b, a)
    return (
        especifica.data_especifica.weekday() == recorrente.dia_semana
        and (not recorrente.vigencia_inicio or especifica.data_especifica >= recorrente.vigencia_inicio)
        and (not recorrente.vigencia_fim or especifica.data_especifica <= recorrente.vigencia_fim)
    )


def _vigencias_colidem(a, b):
    inicio_a = a.vigencia_inicio or date.min
    fim_a = a.vigencia_fim or date.max
    inicio_b = b.vigencia_inicio or date.min
    fim_b = b.vigencia_fim or date.max
    return max(inicio_a, inicio_b) <= min(fim_a, fim_b)


def _horarios_colidem(a, b):
    return _minutes(_parse_hhmm(a.hora_inicio, 'hora_inicio')) < _minutes(_parse_hhmm(b.hora_fim, 'hora_fim')) and _minutes(_parse_hhmm(b.hora_inicio, 'hora_inicio')) < _minutes(_parse_hhmm(a.hora_fim, 'hora_fim'))


def _tem_conflito_regra(dados, ignorar_id=None):
    if dados['tipo'] == 'bloqueio':
        return False
    regras = DisponibilidadeAgenda.query.filter_by(
        profissional_id=dados['profissional_id'],
        ativo=True
    ).all()
    candidata = DisponibilidadeAgenda(**dados, criado_por_id=1)
    for regra in regras:
        if ignorar_id and regra.id == ignorar_id:
            continue
        if regra.tipo == 'bloqueio' or regra.especialidade_id != dados['especialidade_id']:
            continue
        if _escopo_datas_colide(candidata, regra) and _horarios_colidem(candidata, regra):
            return regra
    return None


def _aplica_regra_na_data(regra, dia):
    if not regra.ativo:
        return False
    if regra.vigencia_inicio and dia < regra.vigencia_inicio:
        return False
    if regra.vigencia_fim and dia > regra.vigencia_fim:
        return False
    if regra.tipo == 'recorrente':
        return regra.dia_semana == dia.weekday()
    return regra.data_especifica == dia


def _regras_disponiveis_no_slot(especialidade_id, profissional_id, dia, horario):
    """Retorna regras ativas que autorizam o slot exato para a profissional."""
    regras = DisponibilidadeAgenda.query.filter(
        DisponibilidadeAgenda.profissional_id == profissional_id,
        DisponibilidadeAgenda.especialidade_id == especialidade_id,
        DisponibilidadeAgenda.ativo.is_(True),
        DisponibilidadeAgenda.tipo != 'bloqueio',
    ).all()
    minuto = _minutes(_parse_hhmm(horario, 'horario'))
    return [
        regra for regra in regras
        if _aplica_regra_na_data(regra, dia)
        and _minutes(_parse_hhmm(regra.hora_inicio, 'hora_inicio')) <= minuto
        and minuto + regra.duracao_minutos <= _minutes(_parse_hhmm(regra.hora_fim, 'hora_fim'))
        and not _bloqueia_horario(dia, horario, especialidade_id, profissional_id)
    ]


def _profissionais_disponiveis_no_slot(especialidade_id, dia, horario):
    """Retorna IDs de profissionais ativas vinculadas e disponíveis no slot."""
    candidatos = Usuario.query.filter(
        Usuario.ativo.is_(True),
        Usuario.especialidades_vinculadas.any(id=especialidade_id),
    ).all()
    return [
        usuario.id for usuario in candidatos
        if _regras_disponiveis_no_slot(especialidade_id, usuario.id, dia, horario)
    ]


def _bloqueia_horario(dia, horario, especialidade_id, profissional_id):
    bloqueios = DisponibilidadeAgenda.query.filter_by(
        profissional_id=profissional_id,
        tipo='bloqueio',
        ativo=True,
        data_especifica=dia
    ).all()
    minuto = _minutes(_parse_hhmm(horario, 'horario'))
    for bloqueio in bloqueios:
        if bloqueio.especialidade_id not in (None, especialidade_id):
            continue
        inicio = _minutes(_parse_hhmm(bloqueio.hora_inicio, 'hora_inicio'))
        fim = _minutes(_parse_hhmm(bloqueio.hora_fim, 'hora_fim'))
        if inicio <= minuto < fim:
            return True
    return False


def _regras_filtradas():
    query = DisponibilidadeAgenda.query
    especialidade_id = request.args.get('especialidade_id', type=int)
    profissional_id = request.args.get('profissional_id', type=int)
    tipo = request.args.get('tipo')
    ativo = request.args.get('ativo')
    if especialidade_id:
        query = query.filter(
            or_(
                DisponibilidadeAgenda.especialidade_id == especialidade_id,
                DisponibilidadeAgenda.tipo == 'bloqueio'
            )
        )
    if profissional_id:
        query = query.filter_by(profissional_id=profissional_id)
    if tipo:
        query = query.filter_by(tipo=tipo)
    if ativo is not None:
        query = query.filter_by(ativo=_bool_value(ativo))
    return query.order_by(DisponibilidadeAgenda.id.desc()).all()


@agendamentos_bp.route('/disponibilidades', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def listar_disponibilidades():
    return jsonify([_serializar_disponibilidade(item) for item in _regras_filtradas()]), 200


@agendamentos_bp.route('/disponibilidades', methods=['POST'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def criar_disponibilidade():
    dados = request.get_json(silent=True) or {}
    try:
        normalizados = _normalizar_disponibilidade(dados)
    except ValueError as exc:
        return jsonify({'msg': str(exc)}), 400

    profissional = Usuario.query.get(normalizados['profissional_id'])
    if not profissional:
        return jsonify({'msg': 'Profissional não encontrada.'}), 404
    if normalizados['especialidade_id']:
        especialidade = Especialidade.query.filter_by(
            id=normalizados['especialidade_id'], ativo=True
        ).first()
        if not especialidade:
            return jsonify({'msg': 'Especialidade inválida ou desativada.'}), 404
        if especialidade not in profissional.especialidades_vinculadas:
            return jsonify({'msg': 'Profissional não está vinculada à especialidade.'}), 400

    conflito = _tem_conflito_regra(normalizados)
    if conflito:
        return jsonify({'msg': 'A regra se sobrepõe a uma disponibilidade ativa existente.', 'conflito_id': conflito.id}), 409

    try:
        usuario_id = _extrair_usuario_id()
        item = DisponibilidadeAgenda(**normalizados, criado_por_id=usuario_id)
        db.session.add(item)
        db.session.commit()
        return jsonify(_serializar_disponibilidade(item)), 201
    except Exception as exc:
        db.session.rollback()
        return jsonify({'msg': 'Erro ao criar disponibilidade.', 'error': str(exc)}), 500


@agendamentos_bp.route('/disponibilidades/<int:id>', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def obter_disponibilidade(id):
    item = DisponibilidadeAgenda.query.get(id)
    if not item:
        return jsonify({'msg': 'Disponibilidade não encontrada.'}), 404
    return jsonify(_serializar_disponibilidade(item)), 200


@agendamentos_bp.route('/disponibilidades/<int:id>', methods=['PUT'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def atualizar_disponibilidade(id):
    item = DisponibilidadeAgenda.query.get(id)
    if not item:
        return jsonify({'msg': 'Disponibilidade não encontrada.'}), 404
    try:
        normalizados = _normalizar_disponibilidade(request.get_json(silent=True) or {}, item)
    except ValueError as exc:
        return jsonify({'msg': str(exc)}), 400

    profissional = Usuario.query.get(normalizados['profissional_id'])
    if not profissional:
        return jsonify({'msg': 'Profissional não encontrada.'}), 404
    if normalizados['especialidade_id']:
        especialidade = Especialidade.query.filter_by(
            id=normalizados['especialidade_id'], ativo=True
        ).first()
        if not especialidade:
            return jsonify({'msg': 'Especialidade inválida ou desativada.'}), 404
        if especialidade not in profissional.especialidades_vinculadas:
            return jsonify({'msg': 'Profissional não está vinculada à especialidade.'}), 400

    conflito = _tem_conflito_regra(normalizados, ignorar_id=id)
    if conflito:
        return jsonify({'msg': 'A regra se sobrepõe a uma disponibilidade ativa existente.', 'conflito_id': conflito.id}), 409

    try:
        for campo, valor in normalizados.items():
            setattr(item, campo, valor)
        item.atualizado_por_id = _extrair_usuario_id()
        db.session.commit()
        return jsonify(_serializar_disponibilidade(item)), 200
    except Exception as exc:
        db.session.rollback()
        return jsonify({'msg': 'Erro ao atualizar disponibilidade.', 'error': str(exc)}), 500


@agendamentos_bp.route('/disponibilidades/<int:id>/status', methods=['PATCH'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira'])
def atualizar_status_disponibilidade(id):
    item = DisponibilidadeAgenda.query.get(id)
    if not item:
        return jsonify({'msg': 'Disponibilidade não encontrada.'}), 404
    dados = request.get_json(silent=True) or {}
    if 'ativo' not in dados:
        return jsonify({'msg': 'O campo "ativo" é obrigatório.'}), 400
    try:
        item.ativo = _bool_value(dados.get('ativo'))
        item.atualizado_por_id = _extrair_usuario_id()
        db.session.commit()
        return jsonify(_serializar_disponibilidade(item)), 200
    except Exception as exc:
        db.session.rollback()
        return jsonify({'msg': 'Erro ao atualizar status da disponibilidade.', 'error': str(exc)}), 500


@agendamentos_bp.route('/horarios-disponiveis', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def listar_horarios_disponiveis():
    especialidade_id = request.args.get('especialidade_id', type=int)
    profissional_id = request.args.get('profissional_id', type=int)
    if not especialidade_id:
        return jsonify({'msg': 'especialidade_id é obrigatório.'}), 400
    try:
        inicio = _parse_iso_date(request.args.get('inicio'), 'inicio', required=True)
        fim = _parse_iso_date(request.args.get('fim'), 'fim', required=True)
    except ValueError as exc:
        return jsonify({'msg': str(exc)}), 400
    if fim < inicio:
        return jsonify({'msg': 'fim deve ser posterior ou igual a inicio.'}), 400
    if (fim - inicio).days > 62:
        return jsonify({'msg': 'O intervalo máximo para consulta é de 62 dias.'}), 400

    especialidade = Especialidade.query.filter_by(id=especialidade_id, ativo=True).first()
    if not especialidade:
        return jsonify({'msg': 'Especialidade inválida ou desativada.'}), 404

    query = DisponibilidadeAgenda.query.filter_by(ativo=True)
    query = query.filter(
        or_(
            DisponibilidadeAgenda.especialidade_id == especialidade_id,
            DisponibilidadeAgenda.tipo == 'bloqueio'
        )
    )
    if profissional_id:
        query = query.filter_by(profissional_id=profissional_id)
    regras = query.all()
    agendamentos = Agendamento.query.filter(
        Agendamento.especialidade_id == especialidade_id,
        Agendamento.data >= inicio,
        Agendamento.data <= fim,
        Agendamento.status.notin_(['cancelado', 'faltou'])
    ).all()
    ocupacao = {}
    for ag in agendamentos:
        if ag.profissional_id is not None:
            chave_ocupacao = (ag.profissional_id, ag.data, ag.horario)
            ocupacao[chave_ocupacao] = ocupacao.get(chave_ocupacao, 0) + 1

    resultado = []
    dia = inicio
    vistos = set()
    while dia <= fim:
        regras_do_dia = [r for r in regras if r.tipo != 'bloqueio' and _aplica_regra_na_data(r, dia)]
        for regra in regras_do_dia:
            inicio_min = _minutes(_parse_hhmm(regra.hora_inicio, 'hora_inicio'))
            fim_min = _minutes(_parse_hhmm(regra.hora_fim, 'hora_fim'))
            passo = regra.duracao_minutos + regra.intervalo_minutos
            cursor = inicio_min
            while cursor + regra.duracao_minutos <= fim_min:
                horario = f'{cursor // 60:02d}:{cursor % 60:02d}'
                chave = (dia.isoformat(), horario, regra.profissional_id)
                if chave not in vistos and not _bloqueia_horario(dia, horario, especialidade_id, regra.profissional_id):
                    vistos.add(chave)
                    ocupados = ocupacao.get((regra.profissional_id, dia, horario), 0)
                    vagas = max(regra.limite_vagas - ocupados, 0)
                    resultado.append({
                        'id': f'{dia.isoformat()}-{horario}-{regra.profissional_id}',
                        'regra_id': regra.id,
                        'data': dia.isoformat(),
                        'horario': horario,
                        'especialidade': {'id': especialidade.id, 'nome': especialidade.nome},
                        'profissional': {'id': regra.profissional.id, 'nome': regra.profissional.nome},
                        'local_atendimento': regra.local_atendimento,
                        'vagas_disponiveis': vagas,
                        'ocupado': vagas == 0
                    })
                cursor += passo
        dia += timedelta(days=1)

    resultado.sort(key=lambda item: (item['data'], item['horario'], item['profissional']['nome']))
    return jsonify(resultado), 200


@agendamentos_bp.route('/paciente/<int:paciente_id>', methods=['GET'], strict_slashes=False)
@jwt_required()
@requer_perfil_db(['Coordenadora', 'Enfermeira', 'Atendente'])
def listar_agendamentos_paciente(paciente_id):
    """
    Listar Agendamentos de uma Paciente Específica
    ---
    tags:
      - Agendamentos
    summary: Retorna todo o histórico de consultas/agendamentos de uma assistida.
    security:
      - BearerAuth: []
    parameters:
      - name: paciente_id
        in: path
        type: integer
        required: true
        example: 2
    responses:
      200:
        description: Histórico de agendamentos retornado com sucesso.
      500:
        description: Erro na busca do histórico.
    """
    try:
        agendamentos = Agendamento.query.filter_by(paciente_id=paciente_id)\
            .order_by(Agendamento.data.desc(), Agendamento.horario.desc())\
            .all()
        
        payload = []
        for ag in agendamentos:
            payload.append({
                'id': ag.id,
                'data': ag.data.strftime('%Y-%m-%d') if hasattr(ag.data, 'strftime') else str(ag.data),
                'horario': ag.horario,
                'status': ag.status,
                'especialidade': {
                    'id': ag.especialidade.id,
                    'nome': ag.especialidade.nome,
                    'area_atuacao': ag.especialidade.area_atuacao
                } if ag.especialidade else None
            })
            
        return jsonify(payload), 200

    except Exception as e:
        return jsonify({'erro': 'Erro ao buscar agendamentos do paciente.', 'detalhes': str(e)}), 500