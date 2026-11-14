"""Shared test setup.

Tests that need a database use a separate, empty test database, never Supabase. By default a temporary Postgres is
started just for the test run (the pixeltable-pgserver package, no Docker needed) and removed afterwards. Set
TEST_DATABASE_URL to use another one (CI does). The tables are created fresh and emptied between tests.
"""

import os
import tempfile

# Test settings, before the app is imported (the app reads settings once).
os.environ["JWT_SECRET"] = "test-secret-that-is-long-enough-for-hs256-tokens"
os.environ.pop("DATABASE_URL", None)

import psycopg  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import NullPool  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.db.models import Base  # noqa: E402
from app.db.session import database_url, get_db  # noqa: E402
from app.main import app  # noqa: E402

get_settings.cache_clear()

@pytest.fixture(scope="session")
def test_database_url():
    """TEST_DATABASE_URL if set, otherwise a temporary Postgres started for this test run."""
    url = os.environ.get("TEST_DATABASE_URL")
    if url:
        yield url
        return
    import pixeltable_pgserver

    server = pixeltable_pgserver.get_server(tempfile.mkdtemp(prefix="ai-swing-test-db-"), cleanup_mode="delete")
    yield server.get_uri()


@pytest.fixture(scope="session")
def engine(test_database_url):
    try:
        psycopg.connect(test_database_url, connect_timeout=10).close()
    except psycopg.OperationalError:
        pytest.skip("No test database could be started (or reached via TEST_DATABASE_URL)")
    eng = create_engine(database_url(test_database_url), poolclass=NullPool)
    Base.metadata.drop_all(eng)
    Base.metadata.create_all(eng)
    return eng


@pytest.fixture
def db(engine):
    """A database session on freshly emptied tables."""
    with engine.begin() as c:
        names = ", ".join(f'"{t}"' for t in Base.metadata.tables)
        c.execute(text(f"truncate {names} restart identity cascade"))
    session = sessionmaker(bind=engine, expire_on_commit=False)()
    yield session
    session.close()


@pytest.fixture
def client(db):
    """The API, using the test database."""
    app.dependency_overrides[get_db] = lambda: db
    yield TestClient(app)
    app.dependency_overrides.clear()
