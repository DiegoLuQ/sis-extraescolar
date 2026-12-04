"""add_talleres_funcionarios_tables

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-12-04 10:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e5f6a7b8c9d0'
down_revision: Union[str, None] = 'd4e5f6a7b8c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if 'talleres_funcionarios' not in existing_tables:
        op.create_table(
            'talleres_funcionarios',
            sa.Column('id', sa.String(length=36), nullable=False),
            sa.Column('colegio_id', sa.String(length=36), nullable=False),
            sa.Column('anio', sa.Integer(), nullable=False),
            sa.Column('nombre', sa.String(length=255), nullable=False),
            sa.Column('orden', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('is_active', sa.Boolean(), nullable=True, server_default=sa.text('1')),
            sa.ForeignKeyConstraint(['colegio_id'], ['colegios.id']),
            sa.PrimaryKeyConstraint('id'),
        )
        op.create_index(op.f('ix_talleres_funcionarios_anio'), 'talleres_funcionarios', ['anio'], unique=False)
        op.create_index(op.f('ix_talleres_funcionarios_colegio_id'), 'talleres_funcionarios', ['colegio_id'], unique=False)

    if 'asistencias_talleres_funcionarios' not in existing_tables:
        op.create_table(
            'asistencias_talleres_funcionarios',
            sa.Column('id', sa.String(length=36), nullable=False),
            sa.Column('taller_funcionario_id', sa.String(length=36), nullable=False),
            sa.Column('colegio_id', sa.String(length=36), nullable=False),
            sa.Column('anio', sa.Integer(), nullable=False),
            sa.Column('mes', sa.Integer(), nullable=False),
            sa.Column('semana_1', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('semana_2', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('semana_3', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('semana_4', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('semana_5', sa.Integer(), nullable=False, server_default='0'),
            sa.ForeignKeyConstraint(['colegio_id'], ['colegios.id']),
            sa.ForeignKeyConstraint(['taller_funcionario_id'], ['talleres_funcionarios.id'], ondelete='CASCADE'),
            sa.PrimaryKeyConstraint('id'),
            sa.UniqueConstraint('taller_funcionario_id', 'anio', 'mes', name='uq_taller_func_anio_mes'),
        )
        op.create_index(op.f('ix_asistencias_talleres_funcionarios_anio'), 'asistencias_talleres_funcionarios', ['anio'], unique=False)
        op.create_index(op.f('ix_asistencias_talleres_funcionarios_colegio_id'), 'asistencias_talleres_funcionarios', ['colegio_id'], unique=False)
        op.create_index(op.f('ix_asistencias_talleres_funcionarios_taller_funcionario_id'), 'asistencias_talleres_funcionarios', ['taller_funcionario_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_asistencias_talleres_funcionarios_taller_funcionario_id'), table_name='asistencias_talleres_funcionarios')
    op.drop_index(op.f('ix_asistencias_talleres_funcionarios_colegio_id'), table_name='asistencias_talleres_funcionarios')
    op.drop_index(op.f('ix_asistencias_talleres_funcionarios_anio'), table_name='asistencias_talleres_funcionarios')
    op.drop_table('asistencias_talleres_funcionarios')

    op.drop_index(op.f('ix_talleres_funcionarios_colegio_id'), table_name='talleres_funcionarios')
    op.drop_index(op.f('ix_talleres_funcionarios_anio'), table_name='talleres_funcionarios')
    op.drop_table('talleres_funcionarios')
