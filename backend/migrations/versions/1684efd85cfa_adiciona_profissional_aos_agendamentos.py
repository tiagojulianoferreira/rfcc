"""adiciona profissional aos agendamentos

Revision ID: 1684efd85cfa
Revises: c3285f1881e3
"""

from alembic import op
import sqlalchemy as sa


revision = '1684efd85cfa'
down_revision = 'c3285f1881e3'
branch_labels = None
depends_on = None


def upgrade():
    """Adiciona a profissional escolhida ao agendamento.

    A migration deliberadamente não altera especialidades.nome. A alteração
    de unicidade foi detectada pelo autogenerate como constraint sem nome e
    não pertence ao escopo desta revisão.
    """
    with op.batch_alter_table('agendamentos', schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                'profissional_id',
                sa.Integer(),
                nullable=True,
            )
        )
        batch_op.create_foreign_key(
            'fk_agendamentos_profissional_id_usuarios',
            'usuarios',
            ['profissional_id'],
            ['id'],
            ondelete='RESTRICT',
        )


def downgrade():
    with op.batch_alter_table('agendamentos', schema=None) as batch_op:
        batch_op.drop_constraint(
            'fk_agendamentos_profissional_id_usuarios',
            type_='foreignkey',
        )
        batch_op.drop_column('profissional_id')
