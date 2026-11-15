"""Remove analyses.report_key (there is no PDF report).

Revision ID: 0003
Revises: 0002
"""

from alembic import op
import sqlalchemy as sa

revision = '0003'
down_revision = '0002'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_column('analyses', 'report_key')


def downgrade() -> None:
    op.add_column('analyses', sa.Column('report_key', sa.Text(), nullable=True))
