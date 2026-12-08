"""Adiciona token_version e tabelas de profissionais

Revision ID: 4c702911eb8b
Revises: b7c8d9e0f1a2
Create Date: 2026-08-24 15:18:43.831030

Esta migracao foi tornada idempotente para tolerar bancos que ja
receberam parte das alteracoes por caminhos manuais ou por uma
execucao anterior interrompida. Cada passo verifica a existencia do
elemento antes de tentar cria-lo, e cada verificacao usa o inspector
do SQLAlchemy, que le o schema real do banco.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision = '4c702911eb8b'
down_revision = 'b7c8d9e0f1a2'
branch_labels = None
depends_on = None


def _table_exists(inspector, name: str) -> bool:
    return name in inspector.get_table_names()


def _column_exists(inspector, table: str, column: str) -> bool:
    return column in {c['name'] for c in inspector.get_columns(table)}


def _constraint_exists(inspector, table: str, name: str) -> bool:
    return name in {c['name'] for c in inspector.get_unique_constraints(table)}


def _index_exists(inspector, table: str, name: str) -> bool:
    return name in {i['name'] for i in inspector.get_indexes(table)}


def upgrade():
    bind = op.get_bind()
    inspector = inspect(bind)

    # ============================================================
    # 1. ADICIONAR TOKEN_VERSION NA TABELA USUARIOS
    # ============================================================
    if not _column_exists(inspector, 'usuarios', 'token_version'):
        with op.batch_alter_table('usuarios', schema=None) as batch_op:
            batch_op.add_column(
                sa.Column('token_version', sa.Integer(), nullable=False, server_default='1')
            )

    # ============================================================
    # 2. CRIAR TABELA DE CATEGORIAS PROFISSIONAIS
    # ============================================================
    if not _table_exists(inspector, 'categorias_profissionais'):
        op.create_table('categorias_profissionais',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('codigo', sa.String(length=40), nullable=False),
            sa.Column('nome', sa.String(length=100), nullable=False),
            sa.Column('conselho_padrao', sa.String(length=30), nullable=True),
            sa.Column('exige_registro', sa.Boolean(), nullable=False, server_default='1'),
            sa.Column('ativo', sa.Boolean(), nullable=False, server_default='1'),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('codigo', name='uq_categorias_codigo'),
            sa.UniqueConstraint('nome', name='uq_categorias_nome')
        )

    # ============================================================
    # 3. CRIAR TABELA DE PROFISSIONAIS
    # ============================================================
    if not _table_exists(inspector, 'profissionais'):
        op.create_table('profissionais',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('usuario_id', sa.Integer(), nullable=False),
            sa.Column('categoria_id', sa.Integer(), nullable=False),
            sa.Column('telefone_profissional', sa.String(length=30), nullable=True),
            sa.Column('observacoes', sa.Text(), nullable=True),
            sa.Column('criado_em', sa.DateTime(), nullable=False),
            sa.Column('atualizado_em', sa.DateTime(), nullable=False),
            sa.ForeignKeyConstraint(['categoria_id'], ['categorias_profissionais.id'],
                                   name='fk_profissionais_categoria_id', ondelete='RESTRICT'),
            sa.ForeignKeyConstraint(['usuario_id'], ['usuarios.id'],
                                   name='fk_profissionais_usuario_id', ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('usuario_id', name='uq_profissionais_usuario_id')
        )

    # ============================================================
    # 4. CRIAR TABELA DE REGISTROS PROFISSIONAIS
    # ============================================================
    if not _table_exists(inspector, 'registros_profissionais'):
        op.create_table('registros_profissionais',
            sa.Column('id', sa.Integer(), nullable=False),
            sa.Column('profissional_id', sa.Integer(), nullable=False),
            sa.Column('conselho', sa.String(length=30), nullable=False),
            sa.Column('numero', sa.String(length=40), nullable=False),
            sa.Column('uf', sa.String(length=2), nullable=False),
            sa.Column('situacao', sa.String(length=20), nullable=False, server_default='informado'),
            sa.Column('principal', sa.Boolean(), nullable=False, server_default='1'),
            sa.Column('observacoes', sa.Text(), nullable=True),
            sa.Column('criado_em', sa.DateTime(), nullable=False),
            sa.Column('atualizado_em', sa.DateTime(), nullable=False),
            sa.ForeignKeyConstraint(['profissional_id'], ['profissionais.id'],
                                   name='fk_registros_profissional_id', ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('conselho', 'numero', 'uf',
                              name='uq_registro_conselho_numero_uf')
        )

    # ============================================================
    # 5. ADICIONAR CONSTRAINT UNIQUE NA ESPECIALIDADE
    # ============================================================
    if not _constraint_exists(inspector, 'especialidades', 'uq_especialidades_nome'):
        with op.batch_alter_table('especialidades', schema=None) as batch_op:
            batch_op.create_unique_constraint('uq_especialidades_nome', ['nome'])

    # ============================================================
    # 6. ADICIONAR INDICES PARA PERFORMANCE
    # ============================================================
    if not _index_exists(inspector, 'agendamentos', 'ix_agendamentos_data'):
        with op.batch_alter_table('agendamentos', schema=None) as batch_op:
            batch_op.create_index('ix_agendamentos_data', ['data'])
    if not _index_exists(inspector, 'agendamentos', 'ix_agendamentos_profissional_id'):
        with op.batch_alter_table('agendamentos', schema=None) as batch_op:
            batch_op.create_index('ix_agendamentos_profissional_id', ['profissional_id'])
    if not _index_exists(inspector, 'agendamentos', 'ix_agendamentos_status'):
        with op.batch_alter_table('agendamentos', schema=None) as batch_op:
            batch_op.create_index('ix_agendamentos_status', ['status'])

    if not _index_exists(inspector, 'disponibilidades_agenda', 'ix_disponibilidades_profissional_id'):
        with op.batch_alter_table('disponibilidades_agenda', schema=None) as batch_op:
            batch_op.create_index('ix_disponibilidades_profissional_id', ['profissional_id'])
    if not _index_exists(inspector, 'disponibilidades_agenda', 'ix_disponibilidades_especialidade_id'):
        with op.batch_alter_table('disponibilidades_agenda', schema=None) as batch_op:
            batch_op.create_index('ix_disponibilidades_especialidade_id', ['especialidade_id'])
    if not _index_exists(inspector, 'disponibilidades_agenda', 'ix_disponibilidades_ativo'):
        with op.batch_alter_table('disponibilidades_agenda', schema=None) as batch_op:
            batch_op.create_index('ix_disponibilidades_ativo', ['ativo'])


def downgrade():
    # O downgrade mantem o comportamento original. Em um banco que
    # recebeu esta migracao de forma parcial, o downgrade pode falhar
    # se algum elemento ja nao existir. Nao foi tornado idempotente
    # porque reverter algo que nao foi aplicado nao faz sentido em
    # producao; em ambiente de desenvolvimento, o banco e descartado.
    bind = op.get_bind()
    inspector = inspect(bind)

    if _index_exists(inspector, 'disponibilidades_agenda', 'ix_disponibilidades_ativo'):
        with op.batch_alter_table('disponibilidades_agenda', schema=None) as batch_op:
            batch_op.drop_index('ix_disponibilidades_ativo')
    if _index_exists(inspector, 'disponibilidades_agenda', 'ix_disponibilidades_especialidade_id'):
        with op.batch_alter_table('disponibilidades_agenda', schema=None) as batch_op:
            batch_op.drop_index('ix_disponibilidades_especialidade_id')
    if _index_exists(inspector, 'disponibilidades_agenda', 'ix_disponibilidades_profissional_id'):
        with op.batch_alter_table('disponibilidades_agenda', schema=None) as batch_op:
            batch_op.drop_index('ix_disponibilidades_profissional_id')

    if _index_exists(inspector, 'agendamentos', 'ix_agendamentos_status'):
        with op.batch_alter_table('agendamentos', schema=None) as batch_op:
            batch_op.drop_index('ix_agendamentos_status')
    if _index_exists(inspector, 'agendamentos', 'ix_agendamentos_profissional_id'):
        with op.batch_alter_table('agendamentos', schema=None) as batch_op:
            batch_op.drop_index('ix_agendamentos_profissional_id')
    if _index_exists(inspector, 'agendamentos', 'ix_agendamentos_data'):
        with op.batch_alter_table('agendamentos', schema=None) as batch_op:
            batch_op.drop_index('ix_agendamentos_data')

    if _constraint_exists(inspector, 'especialidades', 'uq_especialidades_nome'):
        with op.batch_alter_table('especialidades', schema=None) as batch_op:
            batch_op.drop_constraint('uq_especialidades_nome', type_='unique')

    if _table_exists(inspector, 'registros_profissionais'):
        op.drop_table('registros_profissionais')
    if _table_exists(inspector, 'profissionais'):
        op.drop_table('profissionais')
    if _table_exists(inspector, 'categorias_profissionais'):
        op.drop_table('categorias_profissionais')

    if _column_exists(inspector, 'usuarios', 'token_version'):
        with op.batch_alter_table('usuarios', schema=None) as batch_op:
            batch_op.drop_column('token_version')