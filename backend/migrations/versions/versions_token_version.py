"""adiciona versionamento para revogacao imediata de sessoes JWT

Revision ID: b7c8d9e0f1a2
Revises: 1684efd85cfa
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect


revision = 'b7c8d9e0f1a2'
down_revision = '1684efd85cfa'
branch_labels = None
depends_on = None


def _has_column(table_name, column_name):
    inspector = inspect(op.get_bind())
    return any(
        column['name'] == column_name
        for column in inspector.get_columns(table_name)
    )


def upgrade():
    if not _has_column('usuarios', 'token_version'):
        with op.batch_alter_table('usuarios', schema=None) as batch_op:
            batch_op.add_column(
                sa.Column(
                    'token_version',
                    sa.Integer(),
                    nullable=False,
                    server_default=sa.text('0'),
                )
            )

        with op.batch_alter_table('usuarios', schema=None) as batch_op:
            batch_op.alter_column(
                'token_version',
                existing_type=sa.Integer(),
                existing_nullable=False,
                server_default=None,
            )


def downgrade():
    if _has_column('usuarios', 'token_version'):
        with op.batch_alter_table('usuarios', schema=None) as batch_op:
            batch_op.drop_column('token_version')
