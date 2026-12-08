"""
Script de Seed para Povoamento e Padronização das Especialidades da RFCC.

Recursos:
1. Idempotente: Pode ser executado múltiplas vezes sem criar duplicatas.
2. Mapeamento Legado: Renomeia registros antigos preservando os IDs e os 
   agendamentos vinculados na tabela 'agendamentos'.
3. Atualização de Schema: Atualiza os campos de preparação, recorrência e ordem de exibição.

Execução:
    python seed_especialidades.py
"""

from app import create_app
from app.extensions import db
from app.agendamento.models import Especialidade

# Lista de especialidades oficiais com todas as propriedades necessárias
ESPECIALIDADES_INICIAIS = [
    {
        "nome": "Ginecologia",
        "area_atuacao": "Medicina",
        "descricao_preparo": "Caso vá realizar ultrassonografia transvaginal, seguir orientação prévia de preparo.",
        "recorrente": True,
        "intervalo_meses": 12,
        "ordem_exibicao": 1,
        "ativo": True
    },
    {
        "nome": "Mastologia",
        "area_atuacao": "Medicina",
        "descricao_preparo": "Trazer mamografias e ultrassonografias mamas anteriores para avaliação comparativa.",
        "recorrente": True,
        "intervalo_meses": 12,
        "ordem_exibicao": 2,
        "ativo": True
    },
    {
        "nome": "Enfermagem / Triagem",
        "area_atuacao": "Enfermagem",
        "descricao_preparo": "Acolhimento, anamnese clínica e coleta de preventivo (Papanicolau).",
        "recorrente": True,
        "intervalo_meses": 12,
        "ordem_exibicao": 3,
        "ativo": True
    },
    {
        "nome": "Psicologia",
        "area_atuacao": "Multidisciplinar",
        "descricao_preparo": "Atendimento individual para acolhimento e suporte emocional.",
        "recorrente": False,
        "intervalo_meses": None,
        "ordem_exibicao": 4,
        "ativo": True
    },
    {
        "nome": "Nutrição",
        "area_atuacao": "Multidisciplinar",
        "descricao_preparo": "Orientação alimentar, reeducação e acompanhamento nutricional.",
        "recorrente": False,
        "intervalo_meses": None,
        "ordem_exibicao": 5,
        "ativo": True
    },
    {
        "nome": "Fisioterapia",
        "area_atuacao": "Multidisciplinar",
        "descricao_preparo": "Atendimento focado em reabilitação pélvica e pós-cirúrgica.",
        "recorrente": False,
        "intervalo_meses": None,
        "ordem_exibicao": 6,
        "ativo": True
    },
    {
        "nome": "Serviço Social",
        "area_atuacao": "Multidisciplinar",
        "descricao_preparo": "Acolhimento social e orientações sobre direitos, benefícios e rede de apoio.",
        "recorrente": False,
        "intervalo_meses": None,
        "ordem_exibicao": 7,
        "ativo": True
    }
]

# Mapeamento de variação de nomes antigos -> Nome oficial padronizado
# Garante que registros cadastrados com variações sejam atualizados sem duplicar
ALIASES_LEGADOS = {
    "Ginecologista": "Ginecologia",
    "Ginecologia Geral": "Ginecologia",
    "Mastologista": "Mastologia",
    "Triagem": "Enfermagem / Triagem",
    "Enfermagem": "Enfermagem / Triagem",
    "Psicóloga": "Psicologia",
    "Nutricionista": "Nutrição",
    "Fisioterapia / Reabilitação": "Fisioterapia",
    "Assistente Social": "Serviço Social"
}


def popular_especialidades():
    app = create_app()
    with app.app_context():
        print("\n🌱 [SEED ESPECIALIDADES] Iniciando o povoamento e padronização...")
        
        inseridos = 0
        atualizados = 0
        renomeados = 0

        # 1. Fase de Padronização de Nomes Legados
        for nome_antigo, nome_oficial in ALIASES_LEGADOS.items():
            esp_legada = Especialidade.query.filter_by(nome=nome_antigo).first()
            esp_oficial_existente = Especialidade.query.filter_by(nome=nome_oficial).first()

            if esp_legada and not esp_oficial_existente:
                print(f"   🔄 Padronizando nome antigo '{nome_antigo}' -> '{nome_oficial}' (Mantendo ID {esp_legada.id})")
                esp_legada.nome = nome_oficial
                renomeados += 1

        db.session.flush()

        # 2. Fase de Atualização e Inserção Idempotente
        for item in ESPECIALIDADES_INICIAIS:
            esp = Especialidade.query.filter_by(nome=item["nome"]).first()
            
            if esp:
                # Atualiza propriedades mantendo a integridade dos dados existentes
                esp.area_atuacao = item["area_atuacao"]
                esp.descricao_preparo = item["descricao_preparo"]
                esp.recorrente = item["recorrente"]
                esp.intervalo_meses = item["intervalo_meses"]
                esp.ordem_exibicao = item["ordem_exibicao"]
                esp.ativo = item["ativo"]
                atualizados += 1
            else:
                # Cria nova especialidade caso não exista
                nova_esp = Especialidade(
                    nome=item["nome"],
                    area_atuacao=item["area_atuacao"],
                    descricao_preparo=item["descricao_preparo"],
                    recorrente=item["recorrente"],
                    intervalo_meses=item["intervalo_meses"],
                    ordem_exibicao=item["ordem_exibicao"],
                    ativo=item["ativo"]
                )
                db.session.add(nova_esp)
                inseridos += 1

        try:
            db.session.commit()
            print("✅ [SEED ESPECIALIDADES] Operação concluída com sucesso!")
            if renomeados > 0:
                print(f"   • Registros legados padronizados: {renomeados}")
            print(f"   • Especialidades novas criadas: {inseridos}")
            print(f"   • Especialidades existentes atualizadas: {atualizados}\n")
        except Exception as e:
            db.session.rollback()
            print(f"❌ [SEED ESPECIALIDADES] Erro ao gravar no banco de dados: {str(e)}\n")


if __name__ == "__main__":
    popular_especialidades()