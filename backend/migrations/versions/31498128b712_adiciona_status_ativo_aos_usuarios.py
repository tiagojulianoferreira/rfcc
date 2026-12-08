"""Adiciona status ativo aos usuarios.

Revision ID: 31498128b712
Revises: d696b288cb2a
Create Date: 2026-08-21 00:00:00
"""

from alembic import op
import sqlalchemy as sa


revision = "31498128b712"
down_revision = "d696b288cb2a"
branch_labels = None
depends_on = None


def upgrade():
    """Adiciona ativo aos usuarios existentes como ativos por padrão."""
    with op.batch_alter_table("usuarios", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                "ativo",
                sa.Boolean(),
                nullable=False,
                server_default=sa.true(),
            )
        )


def downgrade():
    """Remove a coluna adicionada nesta revisão."""
    with op.batch_alter_table("usuarios", schema=None) as batch_op:
        batch_op.drop_column("ativo")
