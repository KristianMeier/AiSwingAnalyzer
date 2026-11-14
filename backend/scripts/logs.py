"""Read the diagnostic log (table app_events) from the database in backend/.env.

    uv run python scripts/logs.py              # the last 40 events
    uv run python scripts/logs.py 100          # the last 100
    uv run python scripts/logs.py --errors     # only warnings and errors
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))

from sqlalchemy import select  # noqa: E402

from app.db.models import AppEvent  # noqa: E402
from app.db.session import get_db  # noqa: E402


def main() -> None:
    args = sys.argv[1:]
    errors_only = "--errors" in args
    count = next((int(a) for a in args if a.isdigit()), 40)
    db = next(get_db())
    query = select(AppEvent).order_by(AppEvent.created_at.desc()).limit(count)
    if errors_only:
        query = query.where(AppEvent.level.in_(["warn", "error"]))
    for e in reversed(list(db.scalars(query))):
        where = f" analysis {str(e.analysis_id)[:8]}" if e.analysis_id else ""
        print(f"{e.created_at:%Y-%m-%d %H:%M:%S}  {e.level.upper():5} {e.source:6} {e.event}{where}  {e.message or ''}")
        if e.detail:
            print("      " + json.dumps(e.detail, ensure_ascii=False)[:600])


if __name__ == "__main__":
    main()
