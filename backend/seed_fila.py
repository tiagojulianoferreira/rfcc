"""
Module: seed_fila.py
Description: Script para popular a fila diária de atendimentos com dados de teste reais no banco de dados (Flask + SQLAlchemy).
Execução: python seed_fila.py
"""

from datetime import datetime, date
import sys
import os

# Permite importação dos módulos da aplicação Flask caso o script esteja fora da raiz
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from app.extensions import db
from app.pacientes.models import Paciente
from app.agendamento.models import Agendamento, Especialidade


def semear_fila_diaria():
    app = create_app()
    with app.app_context():
        data_hoje = date.today()
        print(f"[*] Iniciando seed da Fila Diária para a data: {data_hoje.strftime('%d/%m/%Y')}...")

        # 1. Garante que exista uma Especialidade para vincular
        especialidade = Especialidade.query.filter(
            Especialidade.nome.ilike('%preventivo%') | Especialidade.nome.ilike('%papanicolau%')
        ).first()

        if not especialidade:
            especialidade = Especialidade(
                nome="Exame Preventivo (Papanicolau)",
                area_atuacao="Ginecologia / Enfermagem",
                ativo=True,
                ordem_exibicao=1
            )
            db.session.add(especialidade)
            db.session.commit()
            print("   [+] Especialidade de teste criada/verificada.")

        # 2. Criar ou Obter Pacientes de Teste
        # Paciente 1: Pré-cadastro criado pela Atendente na Recepção (cadastro_parcial = True)
        p1 = Paciente.query.filter_by(cpf="12345678901").first()
        if not p1:
            p1 = Paciente(
                nome="Rosa Maria de Oliveira",
                cpf="12345678901",
                telefone="48998112233",
                cadastro_parcial=True,  # Requer complementação na triagem
                status="Ativo"
            )
            db.session.add(p1)

        # Paciente 2: Assistida antiga com cadastro completo agendada
        p2 = Paciente.query.filter_by(cpf="98765432100").first()
        if not p2:
            p2 = Paciente(
                nome="Terezinha de Jesus Santos",
                cpf="98765432100",
                telefone="48988445566",
                data_nascimento=datetime.strptime("1965-05-12", "%Y-%m-%d").date(),
                cadastro_parcial=False,
                status="Ativo"
            )
            db.session.add(p2)

        # Paciente 3: Assistida que já concluiu o atendimento com a enfermagem
        p3 = Paciente.query.filter_by(cpf="45678901234").first()
        if not p3:
            p3 = Paciente(
                nome="Maria Aparecida da Silva",
                cpf="45678901234",
                telefone="48991223344",
                data_nascimento=datetime.strptime("1978-09-20", "%Y-%m-%d").date(),
                cadastro_parcial=False,
                status="Ativo"
            )
            db.session.add(p3)

        db.session.commit()
        print("   [+] Pacientes de teste sincronizadas no banco.")

        # 3. Limpa agendamentos de teste anteriores na data de hoje para evitar duplicações
        Agendamento.query.filter_by(data=data_hoje).delete()
        db.session.commit()

        # 4. Inserção dos Agendamentos Gerados pela Atendente
        agendamentos_teste = [
            Agendamento(
                paciente_id=p1.id,
                especialidade_id=especialidade.id,
                data=data_hoje,
                horario="13:30",
                status="confirmado"  # Aguardando Triagem da Enfermagem
            ),
            Agendamento(
                paciente_id=p2.id,
                especialidade_id=especialidade.id,
                data=data_hoje,
                horario="14:15",
                status="em_atendimento"  # Em atendimento no momento
            ),
            Agendamento(
                paciente_id=p3.id,
                especialidade_id=especialidade.id,
                data=data_hoje,
                horario="15:00",
                status="realizado"  # Triagem e prontuário concluídos
            )
        ]

        db.session.add_all(agendamentos_teste)
        db.session.commit()

        print("   [✔] 3 Agendamentos inseridos com sucesso na fila do dia!")
        print("[SUCCESS] Seed concluído. Acesse o painel e selecione a data de hoje para visualizar.")


if __name__ == "__main__":
    semear_fila_diaria()