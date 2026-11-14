"""Alembic's connection to the database: uses DATABASE_URL_MIGRATIONS (Supabase's session pooler) from backend/.env."""

from alembic import context
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

from app.config import get_settings
from app.db.models import Base
from app.db.session import database_url

target_metadata = Base.metadata


def run_migrations() -> None:
    settings = get_settings()
    url = settings.database_url_migrations or settings.database_url
    if not url:
        raise RuntimeError("Set DATABASE_URL_MIGRATIONS in backend/.env")
    engine = create_engine(database_url(url), poolclass=NullPool)
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata, compare_type=True)
        with context.begin_transaction():
            context.run_migrations()


run_migrations()
