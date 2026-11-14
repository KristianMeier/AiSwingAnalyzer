"""The connection to the database.

Routes get a database session with `Depends(get_db)`: FastAPI opens it for the request and closes it afterwards.

Two settings matter on Vercel with Supabase:
- No connection pool (NullPool). Vercel starts and stops copies of the backend all the time; Supabase's
  "transaction pooler" (port 6543) already shares connections, so we open one per request and close it again.
- No prepared statements (`prepare_threshold=None`). The transaction pooler cannot keep them between requests.
"""

from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import get_settings


def database_url(url: str) -> str:
    """SQLAlchemy needs to be told to use the psycopg (version 3) driver."""
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url


@lru_cache
def get_engine() -> Engine:
    url = get_settings().database_url
    if not url:
        raise RuntimeError("DATABASE_URL is not set (backend/.env locally, Vercel settings online).")
    return create_engine(
        database_url(url),
        poolclass=NullPool,
        connect_args={"prepare_threshold": None, "connect_timeout": 15},
    )


def get_db() -> Iterator[Session]:
    """One database session per request."""
    session = sessionmaker(bind=get_engine(), expire_on_commit=False)()
    try:
        yield session
    finally:
        session.close()
