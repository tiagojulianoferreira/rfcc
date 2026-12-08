"""
Script de Povoamento de Dados (Seed) para a Rede Feminina de Combate ao Câncer (RFCC)
Gera 50 pacientes fictícias com especialidades, agendamentos e prontuários realistas.
"""

import random
from datetime import datetime, date, timedelta
from app import create_app
from app.extensions import db
from app.pacientes.models import Paciente, ProntuarioItem, ExamePreventivo, Procedimento
from app.agendamento.models import Agendamento, Especialidade
from app.auth.models import Usuario

# Listas de dados fictícios para geração aleatória
NOMES = [
    "Maria Silva", "Ana Souza", "Francisca Oliveira", "Antônia Costa", "Adriana Pereira",
    "Juliana Ferreira", "Márcia Rodrigues", "Fernanda Alves", "Patricia Lima", "Aline Santos",
    "Sandra Ribeiro", "Camila Carvalho", "Bruna Mendes", "Vanessa Barros", "Rita de Cássia",
    "Sônia Regina", "Luciana Freitas", "Clarice Lispector", "Marlene Machado", "Terezinha de Jesus",
    "Claudia Arantes", "Vera Lúcia", "Rosângela Duarte", "Simone Tegoni", "Eliane Cardoso",
    "Ester Ramos", "Denise Rocha", "Cristina Guimarães", "Jaqueline Nogueira", "Sueli Farias",
    "Helena Meireles", "Mônica Peixoto", "Tânia Mara", "Silvana Bernardes", "Fabiana Prado",
    "Gisele Bündchen", "Ivete Sangalo", "Elis Regina", "Taís Araújo", "Leandra Leal",
    "Débora Falabella", "Glória Pires", "Fernanda Montenegro", "Renata Sorrah", "Marisa Monte",
    "Cássia Eller", "Zélia Duncan", "Gal Costa", "Maria Bethânia", "Sonia Braga"
]

BAIRROS_TUBARAO = [
    "Centro", "Oficinas", "Vila Moema", "Humaitá", "Santo Antônio", 
    "Dehon", "Passagem", "Sombrio", "São Martinho", "Morro da Fumaça"
]

ESPECIALIDADES_BASE = [
    {"nome": "Exame Preventivo (Papanicolau)", "area_atuacao": "Enfermagem", "descricao_preparo": "Abstinência sexual de 48h.", "recorrente": True, "intervalo_meses": 12},
    {"nome": "Consulta Ginecológica", "area_atuacao": "Medicina", "descricao_preparo": None, "recorrente": True, "intervalo_meses": 12},
    {"nome": "Consulta Mastológica", "area_atuacao": "Medicina", "descricao_preparo": "Trazer exames de imagem anteriores.", "recorrente": False, "intervalo_meses": None},
    {"nome": "Atendimento Psicológico", "area_atuacao": "Psicologia", "descricao_preparo": None, "recorrente": False, "intervalo_meses": None},
    {"nome": "Orientação Nutricional", "area_atuacao": "Nutrição", "descricao_preparo": None, "recorrente": False, "intervalo_meses": None}
]

RESULTADOS_PREVENTIVO = [
    "Dentro dos limites da normalidade no material examinado.",
    "Alterações celulares benignas reativas ou reparativas.",
    "Negativo para lesão intraepitelial ou malignidade.",
    "Apresenta microbiota compatível com Lactobacillus sp."
]

CONDUTAS = [
    "Repetir exame preventivo em 1 ano.",
    "Repetir exame em 3 anos se mantido padrão negativo.",
    "Encaminhar para colposcopia para avaliação pormenorizada.",
    "Orientada sobre higiene íntima e uso de medicação tópica."
]

def gerar_cpf():
    """Gera um CPF fictício limpo de 11 dígitos"""
    return "".join([str(random.randint(0, 9)) for _ in range(11)])

def gerar_telefone():
    """Gera um telefone no formato DDD 48"""
    return f"4899{random.randint(1000000, 9999999)}"

def seed_database():
    app = create_app()
    with app.app_context():
        print("🌱 Iniciando o povoamento do banco de dados...")

        # 1. Garante a existência de ao menos um Usuário (criador dos registros)
        usuario_criador = Usuario.query.first()
        if not usuario_criador:
            usuario_criador = Usuario(
                nome="Voluntária Padrão",
                email="admin@rfcc.org.br",
                perfil="Coordenadora",
                ativo=True
            )
            # Define senha caso o modelo exija
            if hasattr(usuario_criador, 'set_senha'):
                usuario_criador.set_senha("123456")
            elif hasattr(usuario_criador, 'senha'):
                usuario_criador.senha = "123456"

            db.session.add(usuario_criador)
            db.session.commit()
            print("✅ Usuário criador padrão verificado/gerado.")

        # 2. Popula as Especialidades Médicas
        especialidades_db = []
        for esp_data in ESPECIALIDADES_BASE:
            existente = Especialidade.query.filter_by(nome=esp_data["nome"]).first()
            if not existente:
                nova_e = Especialidade(
                    nome=esp_data["nome"],
                    area_atuacao=esp_data["area_atuacao"],
                    descricao_preparo=esp_data["descricao_preparo"],
                    recorrente=esp_data["recorrente"],
                    intervalo_meses=esp_data["intervalo_meses"],
                    ativo=True
                )
                db.session.add(nova_e)
                especialidades_db.append(nova_e)
            else:
                especialidades_db.append(existente)
        db.session.commit()
        print(f"✅ {len(especialidades_db)} Especialidades verificadas/criadas.")

        # 3. Popula Procedimentos Médicos para Triagem Clínica (se a tabela existir)
        procedimentos_db = []
        try:
            for proc_data in ESPECIALIDADES_BASE:
                existente = Procedimento.query.filter_by(nome=proc_data["nome"]).first()
                if not existente:
                    novo_proc = Procedimento(nome=proc_data["nome"], categoria=proc_data["area_atuacao"], ativo=True)
                    db.session.add(novo_proc)
                    procedimentos_db.append(novo_proc)
                else:
                    procedimentos_db.append(existente)
            db.session.commit()
        except Exception as e:
            db.session.rollback()

        # 4. Gerar 50 Pacientes com Agendamentos
        data_hoje = date(2026, 8, 3) # Data de referência da aplicação
        pacientes_criados = 0

        for nome in NOMES:
            cpf = gerar_cpf()
            while Paciente.query.filter_by(cpf=cpf).first():
                cpf = gerar_cpf()

            is_parcial = random.random() < 0.20
            data_nasc = date(
                year=random.randint(1950, 2002),
                month=random.randint(1, 12),
                day=random.randint(1, 28)
            ) if not is_parcial else None

            paciente = Paciente(
                nome=nome,
                cpf=cpf,
                telefone=gerar_telefone(),
                data_nascimento=data_nasc,
                cadastro_parcial=is_parcial,
                status="Ativo"
            )

            if hasattr(paciente, 'usuario_id'):
                paciente.usuario_id = usuario_criador.id

            if not is_parcial and hasattr(paciente, 'rua'):
                paciente.rua = f"Rua {random.choice(['Lauro Müller', 'Simeão Esmeraldino', 'Altamiro Guimarães'])}"
                paciente.numero = str(random.randint(10, 1500))
                paciente.bairro = random.choice(BAIRROS_TUBARAO)
                paciente.cidade = "Tubarão"
                paciente.estado = "SC"
                paciente.cep = "88700000"

            db.session.add(paciente)
            db.session.flush()

            # Gerar de 1 a 3 agendamentos por paciente
            num_agendamentos = random.randint(1, 3)
            for _ in range(num_agendamentos):
                offset_dias = random.choice([
                    random.randint(-30, -1),  # Passado
                    0,                         # HOJE! (03/08/2026)
                    0,                         # Maior peso para hoje
                    random.randint(1, 15)     # Futuro
                ])
                
                dt_agendamento = data_hoje + timedelta(days=offset_dias)

                if offset_dias < 0:
                    status_agendamento = random.choice(['realizado', 'realizado', 'cancelado'])
                elif offset_dias == 0:
                    status_agendamento = random.choice(['confirmado', 'em_atendimento', 'realizado'])
                else:
                    status_agendamento = random.choice(['confirmado', 'confirmado'])

                esp_sorteada = random.choice(especialidades_db)
                horario_fmt = f"{random.randint(8, 16):02d}:00"

                # Criação do Agendamento usando os campos exatos do modelo
                agendamento = Agendamento(
                    paciente_id=paciente.id,
                    especialidade_id=esp_sorteada.id,
                    data=dt_agendamento,
                    horario=horario_fmt,
                    status=status_agendamento,
                    criado_por=usuario_criador.id
                )
                db.session.add(agendamento)
                db.session.flush()

                # Se o atendimento foi 'realizado', lança o histórico clínico no prontuário
                if status_agendamento == 'realizado':
                    item_prontuario = ProntuarioItem(
                        paciente_id=paciente.id,
                        descricao_clinica=f"Consulta e procedimento de {esp_sorteada.nome} concluídos com sucesso. Paciente assintomática.",
                        dados_dinamicos={
                            "dum": "2026-07-10",
                            "gesta": str(random.randint(0, 4)),
                            "para": str(random.randint(0, 3)),
                            "aborto": "0"
                        },
                        data_registro=datetime.combine(dt_agendamento, datetime.min.time())
                    )

                    if hasattr(item_prontuario, 'profissional_id'):
                        item_prontuario.profissional_id = usuario_criador.id

                    if procedimentos_db and hasattr(item_prontuario, 'procedimentos'):
                        item_prontuario.procedimentos.append(procedimentos_db[0])
                        
                    db.session.add(item_prontuario)

                    if "Preventivo" in esp_sorteada.nome:
                        preventivo = ExamePreventivo(
                            paciente_id=paciente.id,
                            epitelio_representado="Escamoso e Glandular",
                            microbiologia="Lactobacillus sp.",
                            resultado=random.choice(RESULTADOS_PREVENTIVO),
                            conduta=random.choice(CONDUTAS),
                            data_registro=datetime.combine(dt_agendamento, datetime.min.time())
                        )
                        if hasattr(preventivo, 'profissional_id'):
                            preventivo.profissional_id = usuario_criador.id
                            
                        db.session.add(preventivo)

            pacientes_criados += 1

        db.session.commit()
        print(f"🎉 Sucesso! {pacientes_criados} pacientes e seus agendamentos foram criados no banco de dados.")

if __name__ == "__main__":
    seed_database()