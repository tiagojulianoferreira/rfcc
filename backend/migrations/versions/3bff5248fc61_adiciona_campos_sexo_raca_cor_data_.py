# migrations/versions/3bff5248fc61_adiciona_campos_sexo_raca_cor_data_.py

"""Adiciona campos sexo, raca_cor, data_atendimento e paciente_oncologico

Revision ID: 3bff5248fc61
Revises: 4c702911eb8b
Create Date: 2026-08-31 17:45:00.000000

"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import sqlite

# revision identifiers, used by Alembic.
revision = '3bff5248fc61'
down_revision = '4c702911eb8b'
branch_labels = None
depends_on = None

def upgrade():
    # ========================================================================
    # 1. ADICIONAR CAMPOS NA TABELA 'pacientes'
    # ========================================================================
    with op.batch_alter_table('pacientes', schema=None) as batch_op:
        # Adiciona coluna sexo
        batch_op.add_column(sa.Column('sexo', sa.String(length=10), nullable=True, server_default='Feminino'))
        # Adiciona coluna raca_cor
        batch_op.add_column(sa.Column('raca_cor', sa.String(length=20), nullable=True, server_default='Não Declarada'))

    # ========================================================================
    # 2. ADICIONAR CAMPOS NA TABELA 'prontuario_itens'
    # ========================================================================
    with op.batch_alter_table('prontuario_itens', schema=None) as batch_op:
        # Adiciona coluna data_atendimento
        batch_op.add_column(sa.Column('data_atendimento', sa.Date(), nullable=True))
        # Adiciona coluna paciente_oncologico
        batch_op.add_column(sa.Column('paciente_oncologico', sa.Boolean(), nullable=False, server_default='0'))

    # ========================================================================
    # 3. REMOVER CONSTRAINT PROBLEMÁTICA (se existir)
    # ========================================================================
    # Nota: O erro original era sobre a tabela 'especialidades'.
    # Se houver alguma constraint problemática, remova-a aqui.
    # Como a migração é para pacientes, não devemos mexer em especialidades.
    # O problema era um artifact da geração automática.

    # ========================================================================
    # 4. ATUALIZAR DADOS EXISTENTES (Opcional)
    # ========================================================================
    # Atualiza registros existentes com valores padrão
    op.execute("UPDATE pacientes SET sexo = 'Feminino' WHERE sexo IS NULL")
    op.execute("UPDATE pacientes SET raca_cor = 'Não Declarada' WHERE raca_cor IS NULL")
    op.execute("UPDATE prontuario_itens SET paciente_oncologico = 0 WHERE paciente_oncologico IS NULL")

def downgrade():
    # ========================================================================
    # 1. REMOVER CAMPOS DA TABELA 'prontuario_itens'
    # ========================================================================
    with op.batch_alter_table('prontuario_itens', schema=None) as batch_op:
        batch_op.drop_column('paciente_oncologico')
        batch_op.drop_column('data_atendimento')

    # ========================================================================
    # 2. REMOVER CAMPOS DA TABELA 'pacientes'
    # ========================================================================
    with op.batch_alter_table('pacientes', schema=None) as batch_op:
        batch_op.drop_column('raca_cor')
        batch_op.drop_column('sexo')