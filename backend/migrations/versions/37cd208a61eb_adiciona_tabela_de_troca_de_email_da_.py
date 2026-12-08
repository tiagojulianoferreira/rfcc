"""adiciona tabela de troca de email da conta

Revision ID: 37cd208a61eb
Revises: a9eb7dafab25
Create Date: 2026-09-30 18:17:40.375902

Esta migracao adiciona a tabela `account_email_change_requests`, que
registra solicitacoes de troca de e-mail em duas etapas. Cada solicitacao
exige confirmacao no e-mail atual e no novo, para impedir sequestro de
conta em caso de sessao comprometida.

Nota sobre os indices de agendamento e disponibilidade:
O autogenerate tambem detectou a remocao dos indices `ix_agendamentos_*`
e `ix_disponibilidades_*`. Esses indices existem no banco mas nao estao
declarados no `models.py`, entao o autogenerate os interpreta como
"indices removidos". Eles NAO devem ser removidos. Os blocos de
`drop_index` e `create_index` foram retirados manualmente deste arquivo.

A correcao definitiva e declarar os indices nos modelos `Agendamento` e
`DisponibilidadeAgenda` em `app/agendamento/models.py`. Enquanto isso nao
for feito, toda nova migracao gerada vai propor remover esses indices, e
sera necessario remover os blocos manualmente.
"""
from alembic import op
import sqlalchemy as sa


revision = '37cd208a61eb'
down_revision = 'a9eb7dafab25'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'account_email_change_requests',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('change_id', sa.String(length=64), nullable=False),
        sa.Column('new_email', sa.String(length=150), nullable=False),
        sa.Column('current_code_hash', sa.String(length=255), nullable=False),
        sa.Column('new_code_hash', sa.String(length=255), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
        sa.Column('confirmed_at', sa.DateTime(), nullable=True),
        sa.Column('attempts', sa.Integer(), server_default='0', nullable=False),
        sa.ForeignKeyConstraint(
            ['user_id'],
            ['usuarios.id'],
            name='fk_email_change_requests_user_id',
            ondelete='CASCADE'
        ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint(
            'change_id',
            name='uq_email_change_requests_change_id'
        )
    )
    with op.batch_alter_table('account_email_change_requests', schema=None) as batch_op:
        batch_op.create_index(
            'ix_account_email_change_requests_created_at',
            ['created_at'],
            unique=False
        )
        batch_op.create_index(
            'ix_account_email_change_requests_user_id',
            ['user_id'],
            unique=False
        )


def downgrade():
    with op.batch_alter_table('account_email_change_requests', schema=None) as batch_op:
        batch_op.drop_index('ix_account_email_change_requests_user_id')
        batch_op.drop_index('ix_account_email_change_requests_created_at')

    op.drop_table('account_email_change_requests')