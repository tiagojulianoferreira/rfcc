"""
Script de Seed para Simulação de Atendimentos Históricos e Volumetria de Relatórios.

Este script gera registros de prontuários com datas distribuídas aleatoriamente 
ao longo dos meses de 2025 e 2026, vinculando procedimentos oficiais para testar 
a Síntese Numérica e os relatórios em CSV/PDF.

Execução:
    python seed_relatorios.py
"""

import random
from datetime import datetime
from app import create_app
from app.extensions import db
from app.pacientes.models import Paciente, Procedimento, ProntuarioItem
from app.auth.models import Usuario  # Ajuste o import se o model de Usuario estiver em outro caminho


def gerar_data_aleatoria(ano: int, mes: int) -> datetime:
    """Retorna uma data e hora aleatória dentro do ano e mês especificados."""
    # Define o limite máximo de dias do mês
    if mes == 2:
        max_dias = 28
    elif mes in [4, 6, 9, 11]:
        max_dias = 30
    else:
        max_dias = 31

    dia = random.randint(1, max_dias)
    hora = random.randint(8, 17)      # Horário de atendimento (08h às 17h)
    minuto = random.randint(0, 59)
    
    return datetime(ano, mes, dia, hora, minuto)


def popular_atendimentos_simulados():
    app = create_app()
    with app.app_context():
        print("\n🌱 [SEED RELATÓRIOS] Iniciando a simulação de atendimentos...")

        # 1. Obter ou criar um usuário profissional para assinar as evoluções
        profissional = Usuario.query.first()
        if not profissional:
            print("❌ Erro: Nenhum usuário encontrado no banco de dados para vincular aos prontuários.")
            print("   Cadastre ao menos um usuário antes de rodar este seed.")
            return

        # 2. Obter ou criar pacientes de teste
        pacientes = Paciente.query.all()
        if not pacientes:
            print("   ⚠️ Nenhum paciente encontrado. Criando pacientes de teste...")
            novos_pacientes = [
                Paciente(nome="Maria Silva", cpf="11122233344", status="Ativo", usuario_id=profissional.id),
                Paciente(nome="Ana Oliveira", cpf="22233344455", status="Ativo", usuario_id=profissional.id),
                Paciente(nome="Carla Souza", cpf="33344455566", status="Ativo", usuario_id=profissional.id),
            ]
            db.session.add_all(novos_pacientes)
            db.session.commit()
            pacientes = Paciente.query.all()

        # 3. Obter os procedimentos ativos
        procedimentos = Procedimento.query.filter_by(ativo=True).all()
        if not procedimentos:
            print("❌ Erro: Nenhum procedimento ativo encontrado no banco.")
            print("   Execute primeiro o script 'python seed_procedimentos.py'.")
            return

        # 4. Definir os anos e faixas de volume de atendimento por mês
        ANOS_SIMULACAO = [2025, 2026]
        total_prontuarios_criados = 0
        total_vinculos_criados = 0

        DESCRICOES_EXEMPLO = [
            "Atendimento de rotina realizado sem intercorrências.",
            "Paciente relata retorno para acompanhamento preventivo.",
            "Coleta realizada com sucesso. Paciente orientada sobre prazos.",
            "Consulta de acompanhamento e orientações de saúde da mulher.",
            "Exame preventivo executado conforme protocolo clinico."
        ]

        # 5. Gerar atendimentos para cada mês de cada ano
        for ano in ANOS_SIMULACAO:
            print(f"   📅 Gerando volumetria para o ano de {ano}...")
            
            for mes in range(1, 13):
                # Define quantidade aleatória de atendimentos por mês (ex: entre 8 e 22 atendimentos)
                qtd_atendimentos_mes = random.randint(8, 22)

                for _ in range(qtd_atendimentos_mes):
                    paciente_sorteado = random.choice(pacientes)
                    data_registro = gerar_data_aleatoria(ano, mes)
                    descricao = random.choice(DESCRICOES_EXEMPLO)

                    # Cria o item do prontuário
                    prontuario = ProntuarioItem(
                        paciente_id=paciente_sorteado.id,
                        descricao_clinica=descricao,
                        data_registro=data_registro,
                        profissional_id=profissional.id
                    )

                    # Seleciona de 1 a 2 procedimentos aleatórios para vincular a esta consulta
                    procedimentos_sorteados = random.sample(
                        procedimentos, 
                        k=random.randint(1, min(2, len(procedimentos)))
                    )
                    
                    prontuario.procedimentos.extend(procedimentos_sorteados)
                    
                    db.session.add(prontuario)
                    total_prontuarios_criados += 1
                    total_vinculos_criados += len(procedimentos_sorteados)

        try:
            db.session.commit()
            print("\n✅ [SEED RELATÓRIOS] Simulação de dados concluída com sucesso!")
            print(f"   • Total de prontuários gerados: {total_prontuarios_criados}")
            print(f"   • Total de vínculos com procedimentos: {total_vinculos_criados}")
            print("   • Anos contemplados: 2025 e 2026\n")
        except Exception as e:
            db.session.rollback()
            print(f"❌ Erro ao salvar dados simulados no banco: {str(e)}\n")


if __name__ == "__main__":
    popular_atendimentos_simulados()