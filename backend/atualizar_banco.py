"""
Script para sincronizar e migrar novas tabelas/colunas no Banco de Dados.
Execução: python atualizar_banco.py
"""
from app import create_app
from app.extensions import db
from sqlalchemy import text

app = create_app()

with app.app_context():
    print("🔄 Sincronizando banco de dados...")
    
    # 1. Cria tabelas novas que ainda não existam (ex: agendamentos)
    db.create_all()
    print("✅ Tabelas verificadas/criadas com sucesso!")

    # 2. Adiciona a coluna 'ordem_exibicao' na tabela 'especialidades' se ela não existir
    with db.engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE especialidades ADD COLUMN ordem_exibicao INTEGER DEFAULT 0 NOT NULL;"))
            conn.commit()
            print("✅ Coluna 'ordem_exibicao' adicionada à tabela 'especialidades'!")
        except Exception as e:
            print("ℹ️ Coluna 'ordem_exibicao' já existe ou não precisou ser alterada.")

print("🚀 Banco atualizado! Tente atualizar a página no navegador.")