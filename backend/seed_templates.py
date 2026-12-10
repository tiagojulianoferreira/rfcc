"""
Script de Seed para Povoamento Inicial de Templates de Prontuários (RFCC).

Idempotente: pode ser executado múltiplas vezes sem duplicar registros,
atualizando o campos_schema caso o template já exista.

Execução:
    python seed_templates.py
"""

from app import create_app
from app.extensions import db
from app.pacientes.models import TemplateProntuario

TEMPLATES_INICIAIS = [
    {
        "titulo": "Exame Citopatológico (Papanicolau)",
        "categoria": "Preventivo",
        "descricao": "Formulário padrão para anamnese e registro de coleta do colo do útero.",
        "campos_schema": [
            {
                "id": "dum",
                "label": "Data da Última Menstruação (DUM)",
                "tipo": "date",
                "obrigatorio": True
            },
            {
                "id": "uso_anticoncepcional",
                "label": "Uso de Contraceptivos?",
                "tipo": "select",
                "opcoes": [
                    "Não utiliza",
                    "Oral (Pílula)",
                    "Injetável",
                    "DIU",
                    "Laqueadura/Histerectomia"
                ],
                "obrigatorio": False
            },
            {
                "id": "queixas_sintomas",
                "label": "Sintomas / Queixas Atuais",
                "tipo": "multiselect",
                "opcoes": [
                    "Assintomática",
                    "Corrimento",
                    "Prurido",
                    "Sangramento pós-coito",
                    "Dor pélvica"
                ],
                "obrigatorio": False
            },
            {
                "id": "epitelio_representado",
                "label": "Epitélio Representado na Amostra",
                "tipo": "select",
                "opcoes": [
                    "Escamoso",
                    "Glandular",
                    "Metaplásico",
                    "Escamoso e Glandular"
                ],
                "obrigatorio": True
            },
            {
                "id": "resultado_citopatologico",
                "label": "Resultado Citopatológico",
                "tipo": "select",
                "opcoes": [
                    "Dentro dos limites da normalidade",
                    "Alterações celulares benignas (Reativo / Inflamatório)",
                    "Atipias de significado indeterminado (ASC-US / ASC-H)",
                    "Lesão intraepitelial de baixo grau (LSIL)",
                    "Lesão intraepitelial de alto grau (HSIL)"
                ],
                "obrigatorio": True
            },
            {
                "id": "conduta_sugerida",
                "label": "Conduta / Recomendação",
                "tipo": "select",
                "opcoes": [
                    "Repetir exame em 3 anos (Rotina)",
                    "Repetir exame em 1 ano",
                    "Repetir exame em 6 meses",
                    "Encaminhar para Colposcopia / Biópsia"
                ],
                "obrigatorio": True
            }
        ]
    },
    {
        "titulo": "Exame Clínico das Mamas (Mastologia)",
        "categoria": "Mastologia",
        "descricao": "Anamnese e registro de palpação das mamas e axilas.",
        "campos_schema": [
            {
                "id": "historico_cancer_mama_familia",
                "label": "Histórico Familiar de Câncer de Mama/Ovário?",
                "tipo": "radio",
                "opcoes": [
                    "Sim (Parentes de 1º grau)",
                    "Sim (Outros parentes)",
                    "Não"
                ],
                "obrigatorio": True
            },
            {
                "id": "palpacao_mama_direita",
                "label": "Mama Direita",
                "tipo": "select",
                "opcoes": [
                    "Sem alterações",
                    "Nódulo palpável",
                    "Espessamento",
                    "Descarga papilar / Esvaziamento"
                ],
                "obrigatorio": True
            },
            {
                "id": "palpacao_mama_esquerda",
                "label": "Mama Esquerda",
                "tipo": "select",
                "opcoes": [
                    "Sem alterações",
                    "Nódulo palpável",
                    "Espessamento",
                    "Descarga papilar / Esvaziamento"
                ],
                "obrigatorio": True
            },
            {
                "id": "solicitacao_imagem",
                "label": "Exames de Imagem Solicitados/Encaminhados",
                "tipo": "multiselect",
                "opcoes": [
                    "Mamografia (Rastreamento)",
                    "Mamografia (Diagnóstica)",
                    "Ultrassonografia de Mamas",
                    "Nenhum"
                ],
                "obrigatorio": False
            }
        ]
    },
    {
        "titulo": "Triagem e Acolhimento Geral",
        "categoria": "Triagem",
        "descricao": "Ficha básica para primeiro atendimento e aferição de sinais vitais.",
        "campos_schema": [
            {
                "id": "pressao_arterial",
                "label": "Pressão Arterial (PA)",
                "tipo": "text",
                "obrigatorio": False
            },
            {
                "id": "peso_kg",
                "label": "Peso (kg)",
                "tipo": "text",
                "obrigatorio": False
            },
            {
                "id": "motivo_consulta",
                "label": "Motivo da Procura pelo Serviço",
                "tipo": "select",
                "opcoes": [
                    "Exame de Rotina",
                    "Sintomas / Dor",
                    "Retorno de Exames",
                    "Encaminhamento Médico"
                ],
                "obrigatorio": True
            }
        ]
    }
]


def executar_seed():
    app = create_app()
    with app.app_context():
        inseridos = 0
        atualizados = 0

        for data in TEMPLATES_INICIAIS:
            template_existente = TemplateProntuario.query.filter_by(
                titulo=data["titulo"]
            ).first()

            if not template_existente:
                novo_template = TemplateProntuario(
                    titulo=data["titulo"],
                    categoria=data["categoria"],
                    descricao=data["descricao"],
                    campos_schema=data["campos_schema"]
                )
                db.session.add(novo_template)
                inseridos += 1
                print(f"✔ Template cadastrado: {data['titulo']}")
            else:
                template_existente.categoria = data["categoria"]
                template_existente.descricao = data["descricao"]
                template_existente.campos_schema = data["campos_schema"]
                atualizados += 1
                print(f"🔄 Template atualizado: {data['titulo']}")

        try:
            db.session.commit()
            print("\n✨ Seed de templates executado com sucesso!")
            print(f"   • Novos templates criados: {inseridos}")
            print(f"   • Templates existentes atualizados: {atualizados}\n")
        except Exception as exc:
            db.session.rollback()
            print(f"❌ Erro ao gravar templates no banco de dados: {exc}\n")
            raise


if __name__ == "__main__":
    executar_seed()