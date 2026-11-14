"""Create all tables (the same as the original SwingAnalyzer, plus check constraints on the text columns).

Revision ID: 0001
Revises: (first migration)

At the end, row level security (RLS) is turned on for every table with no rules. That blocks Supabase's public
Data API from reading the tables; the backend connects as the table owner and is not affected.
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None

TABLES = ["users", "analyses", "frames", "purchases", "chat_messages", "rate_limit_hits", "app_events"]


def upgrade() -> None:
    op.create_table('app_events',
    sa.Column('id', sa.BigInteger(), autoincrement=True, nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('level', sa.Text(), nullable=False),
    sa.Column('source', sa.Text(), nullable=False),
    sa.Column('event', sa.Text(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=True),
    sa.Column('analysis_id', sa.UUID(), nullable=True),
    sa.Column('message', sa.Text(), nullable=True),
    sa.Column('detail', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.CheckConstraint("level in ('info', 'warn', 'error')", name='app_events_level_valid'),
    sa.CheckConstraint("source in ('server', 'client')", name='app_events_source_valid'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('app_events_created_idx', 'app_events', ['created_at'], unique=False)
    op.create_table('rate_limit_hits',
    sa.Column('id', sa.BigInteger(), autoincrement=True, nullable=False),
    sa.Column('key', sa.Text(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('rate_limit_hits_key_created_idx', 'rate_limit_hits', ['key', 'created_at'], unique=False)
    op.create_table('users',
    sa.Column('id', sa.UUID(), server_default=sa.text('gen_random_uuid()'), nullable=False),
    sa.Column('email', sa.Text(), nullable=False),
    sa.Column('password_hash', sa.Text(), nullable=False),
    sa.Column('credits', sa.Integer(), server_default='0', nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint('credits >= 0', name='users_credits_non_negative'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('users_email_unique', 'users', ['email'], unique=True)
    op.create_table('analyses',
    sa.Column('id', sa.UUID(), server_default=sa.text('gen_random_uuid()'), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('kind', sa.Text(), nullable=False),
    sa.Column('status', sa.Text(), server_default='uploading', nullable=False),
    sa.Column('handedness', sa.Text(), server_default='right', nullable=False),
    sa.Column('frame_count', sa.Integer(), nullable=False),
    sa.Column('score', sa.Float(), nullable=True),
    sa.Column('metrics', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.Column('top_frame_index', sa.Integer(), nullable=True),
    sa.Column('result', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.Column('model', sa.Text(), nullable=True),
    sa.Column('error', sa.Text(), nullable=True),
    sa.Column('clip_name', sa.Text(), nullable=True),
    sa.Column('report_key', sa.Text(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("handedness in ('right', 'left')", name='analyses_handedness_valid'),
    sa.CheckConstraint("kind in ('free', 'paid')", name='analyses_kind_valid'),
    sa.CheckConstraint("status in ('uploading', 'processing', 'complete', 'failed')", name='analyses_status_valid'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('analyses_one_free_per_user', 'analyses', ['user_id'], unique=True, postgresql_where=sa.text("kind = 'free'"))
    op.create_index('analyses_user_created_idx', 'analyses', ['user_id', 'created_at'], unique=False)
    op.create_table('purchases',
    sa.Column('id', sa.UUID(), server_default=sa.text('gen_random_uuid()'), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=False),
    sa.Column('provider', sa.Text(), nullable=False),
    sa.Column('provider_ref', sa.Text(), nullable=True),
    sa.Column('credits_granted', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("provider in ('mock', 'stripe', 'apple')", name='purchases_provider_valid'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('purchases_provider_ref_unique', 'purchases', ['provider_ref'], unique=True, postgresql_where=sa.text('provider_ref is not null'))
    op.create_table('chat_messages',
    sa.Column('id', sa.UUID(), server_default=sa.text('gen_random_uuid()'), nullable=False),
    sa.Column('analysis_id', sa.UUID(), nullable=False),
    sa.Column('role', sa.Text(), nullable=False),
    sa.Column('content', sa.Text(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("role in ('user', 'assistant')", name='chat_messages_role_valid'),
    sa.ForeignKeyConstraint(['analysis_id'], ['analyses.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('chat_messages_analysis_idx', 'chat_messages', ['analysis_id', 'created_at'], unique=False)
    op.create_table('frames',
    sa.Column('id', sa.UUID(), server_default=sa.text('gen_random_uuid()'), nullable=False),
    sa.Column('analysis_id', sa.UUID(), nullable=False),
    sa.Column('idx', sa.Integer(), nullable=False),
    sa.Column('storage_key', sa.Text(), nullable=False),
    sa.Column('width', sa.Integer(), nullable=False),
    sa.Column('height', sa.Integer(), nullable=False),
    sa.Column('time_ms', sa.Integer(), nullable=True),
    sa.Column('landmarks', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    sa.ForeignKeyConstraint(['analysis_id'], ['analyses.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index('frames_analysis_idx_unique', 'frames', ['analysis_id', 'idx'], unique=True)

    for table in TABLES:
        op.execute(f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    op.drop_index('frames_analysis_idx_unique', table_name='frames')
    op.drop_table('frames')
    op.drop_index('chat_messages_analysis_idx', table_name='chat_messages')
    op.drop_table('chat_messages')
    op.drop_index('purchases_provider_ref_unique', table_name='purchases', postgresql_where=sa.text('provider_ref is not null'))
    op.drop_table('purchases')
    op.drop_index('analyses_user_created_idx', table_name='analyses')
    op.drop_index('analyses_one_free_per_user', table_name='analyses', postgresql_where=sa.text("kind = 'free'"))
    op.drop_table('analyses')
    op.drop_index('users_email_unique', table_name='users')
    op.drop_table('users')
    op.drop_index('rate_limit_hits_key_created_idx', table_name='rate_limit_hits')
    op.drop_table('rate_limit_hits')
    op.drop_index('app_events_created_idx', table_name='app_events')
    op.drop_table('app_events')
