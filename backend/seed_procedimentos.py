"""
Script de Seed para povoamento e padronização dos Procedimentos/Exames
oferecidos pela Rede Feminina de Combate ao Câncer (RFCC).

Recursos de Compatibilidade:
1. Idempotente: Pode ser executado múltiplas vezes sem duplicar dados.
2. Mapeamento de Aliases Legados: Renomeia registros antigos mantendo o mesmo ID,
   preservando os históricos vinculados em 'prontuario_procedimentos'.

Execução:
    python seed_procedimentos.py
"""

from app import create_app
from app.extensions import db
from app.pacientes.models import Procedimento

# Lista de procedimentos oficiais padronizados
PROCEDIMENTOS_INICIAIS = [
    {
        "nome": "Exame de Mamas",
        "categoria": "Preventivo",
        "ordem_exibicao": 1,
        "ativo": True
    },
    {
        "nome": "Exame Preventivo (Papanicolau)",
        "categoria": "Preventivo",
        "ordem_exibicao": 2,
        "ativo": True
    },
    {
        "nome": "Consulta Ginecológica",
        "categoria": "Consulta",
        "ordem_exibicao": 3,
        "ativo": True
    },
    {
        "nome": "Ultrassonografia Mamária",
        "categoria": "Ambulatorial",
        "ordem_exibicao": 4,
        "ativo": True
    },
    {
        "nome": "Ultrassonografia Transvaginal",
        "categoria": "Ambulatorial",
        "ordem_exibicao": 5,
        "ativo": True
    },
    {
        "nome": "Encaminhamento para Mamografia",
        "categoria": "Ambulatorial",
        "ordem_exibicao": 6,
        "ativo": True
    },
    {
        "nome": "Biópsia / Anátomo-patológico",
        "categoria": "Ambulatorial",
        "ordem_exibicao": 7,
        "ativo": True
    }
]

# Mapeamento de variação de nomes antigos -> Nome oficial padronizado
# Garante compatibilidade caso seeds anteriores tenham usado nomes ligeiramente diferentes
ALIASES_LEGADOS = {
    "Papanicolau": "Exame Preventivo (Papanicolau)",
    "Preventivo": "Exame Preventivo (Papanicolau)",
    "Coleta de Papanicolau": "Exame Preventivo (Papanicolau)",
    "Exame das Mamas": "Exame de Mamas",
    "Consulta": "Consulta Ginecológica",
    "Ultrassom Transvaginal": "Ultrassonografia Transvaginal",
    "Ultrassom Mamária": "Ultrassonografia Mamária",
    "Biópsia": "Biópsia / Anátomo-patológico",
    "Biópsia Papanicolau": "Biópsia / Anátomo-patológico",
}


def popular_procedimentos():
    app = create_app()
    with app.app_context():
        print("\n🌱 [SEED] Iniciando o povoamento e padronização da tabela de procedimentos...")
        
        inseridos = 0
        atualizados = 0
        renomeados = 0

        # 1. Fase de Padronização de Nomes Legados
        for nome_antigo, nome_oficial in ALIASES_LEGADOS.items():
            proc_legado = Procedimento.query.filter_by(nome=nome_antigo).first()
            proc_oficial_existente = Procedimento.query.filter_by(nome=nome_oficial).first()

            if proc_legado and not proc_oficial_existente:
                print(f"   🔄 Padronizando nome antigo '{nome_antigo}' -> '{nome_oficial}' (Mantendo ID {proc_legado.id})")
                proc_legado.nome = nome_oficial
                renomeados += 1

        db.session.flush()

        # 2. Fase de Atualização e Inserção Idempotente
        for item in PROCEDIMENTOS_INICIAIS:
            proc = Procedimento.query.filter_by(nome=item["nome"]).first()
            
            if proc:
                # Atualiza propriedades mantendo integridade
                proc.categoria = item["categoria"]
                proc.ordem_exibicao = item["ordem_exibicao"]
                proc.ativo = item["ativo"]
                atualizados += 1
            else:
                # Cria novo procedimento caso não exista
                novo_proc = Procedimento(
                    nome=item["nome"],
                    categoria=item["categoria"],
                    ordem_exibicao=item["ordem_exibicao"],
                    ativo=item["ativo"]
                )
                db.session.add(novo_proc)
                inseridos += 1

        try:
            db.session.commit()
            print("✅ [SEED] Operação concluída com sucesso!")
            if renomeados > 0:
                print(f"   • Registros legados padronizados: {renomeados}")
            print(f"   • Procedimentos novos criados: {inseridos}")
            print(f"   • Procedimentos existentes atualizados: {atualizados}\n")
        except Exception as e:
            db.session.rollback()
            print(f"❌ [SEED] Erro ao gravar procedimentos no banco de dados: {str(e)}\n")


if __name__ == "__main__":
    popular_procedimentos()