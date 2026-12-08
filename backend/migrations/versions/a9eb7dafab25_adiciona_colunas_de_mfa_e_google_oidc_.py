"""adiciona colunas de mfa e google oidc em usuarios

Revision ID: a9eb7dafab25
Revises: 3bff5248fc61
Create Date: 2026-09-30 18:06:54.344129

Esta migracao adiciona as colunas de autenticacao em duas etapas (MFA)
e o vinculo com Google OpenID Connect na tabela `usuarios`.

Nota sobre os indices removidos pelo autogenerate:
O autogenerate detectou a remocao dos indices `ix_agendamentos_*` e
`ix_disponibilidades_*`. Esses indices foram criados pela migracao
`4c702911eb8b` diretamente via `op.create_index`, sem contrapartida
no `models.py`. O autogenerate interpreta isso como "indices
removidos", mas eles devem permanecer. Por isso, os blocos de
`drop_index` foram removidos manualmente deste arquivo.

Para evitar que o autogenerate proponha a remocao novamente em
execucoes futuras, os indices devem ser declarados no `models.py`
ou ignorados via `include_object` no `env.py`. Fica registrado como
divida tecnica.

Nota sobre o nome da constraint unique:
O autogenerate gerou a constraint com nome `None`, o que faz o SQLite
criar um nome interno. Demos o nome explicito `uq_usuarios_google_sub`
para que o `downgrade` possa referencia-la e para legibilidade.
"""
from alembic import op
import sqlalchemy as sa


revision = 'a9eb7dafab25'
down_revision = '3bff5248fc61'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('usuarios', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column('mfa_enabled', sa.Boolean(), server_default=sa.text('0'), nullable=False)
        )
        batch_op.add_column(
            sa.Column('mfa_preferred_method', sa.String(length=20), nullable=True)
        )
        batch_op.add_column(
            sa.Column('totp_secret_encrypted', sa.String(length=255), nullable=True)
        )
        batch_op.add_column(
            sa.Column('mfa_enabled_at', sa.DateTime(), nullable=True)
        )
        batch_op.add_column(
            sa.Column('google_sub', sa.String(length=255), nullable=True)
        )
        batch_op.add_column(
            sa.Column('google_email', sa.String(length=150), nullable=True)
        )
        batch_op.create_unique_constraint('uq_usuarios_google_sub', ['google_sub'])


def downgrade():
    with op.batch_alter_table('usuarios', schema=None) as batch_op:
        batch_op.drop_constraint('uq_usuarios_google_sub', type_='unique')
        batch_op.drop_column('google_email')
        batch_op.drop_column('google_sub')
        batch_op.drop_column('mfa_enabled_at')
        batch_op.drop_column('totp_secret_encrypted')
        batch_op.drop_column('mfa_preferred_method')
        batch_op.drop_column('mfa_enabled')