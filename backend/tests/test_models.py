"""The table descriptions match what the migration creates (no database needed)."""

from app.db.models import Base
from app.db.session import database_url


def test_all_tables_are_described() -> None:
    assert set(Base.metadata.tables) == {
        "users", "analyses", "frames", "purchases", "chat_messages", "rate_limit_hits", "app_events",
    }


def test_one_free_analysis_per_user_is_a_database_rule() -> None:
    index = next(i for i in Base.metadata.tables["analyses"].indexes if i.name == "analyses_one_free_per_user")
    assert index.unique
    assert str(index.dialect_options["postgresql"]["where"]) == "kind = 'free'"


def test_database_url_uses_the_psycopg_driver() -> None:
    assert database_url("postgresql://u:p@host:6543/postgres") == "postgresql+psycopg://u:p@host:6543/postgres"
