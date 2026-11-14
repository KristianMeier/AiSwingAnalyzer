# Migrations

A migration is a small script that changes the database's tables, run once per database. They live in
`versions/`, numbered in order, and each one can be undone (`downgrade`).

```bash
uv run alembic upgrade head                                 # bring the database up to date (uses DATABASE_URL_MIGRATIONS)
uv run alembic revision --autogenerate --rev-id 0002 -m "add something"   # after changing app/db/models.py
uv run alembic current                                      # which migration the database is at
```

Read a generated migration before running it: autogenerate is a draft, not always right.
