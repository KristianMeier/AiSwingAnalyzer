"""The diagnostic log (table app_events): what went wrong, and how long each step took.

Read it with `uv run python scripts/logs.py` (see that file). No images, video or secrets are ever logged.
Logging never raises: a failing log must not break the request it describes.
"""

import traceback
import uuid

from sqlalchemy.orm import Session

from app.db.models import AppEvent


def log_event(
    db: Session,
    level: str,
    event: str,
    *,
    user_id: uuid.UUID | None = None,
    analysis_id: uuid.UUID | None = None,
    message: str | None = None,
    detail: dict | None = None,
    source: str = "server",
) -> None:
    """Write one event (also printed, so it shows in Vercel's own logs)."""
    print(f"[{level}] {event}{f' {analysis_id}' if analysis_id else ''}{f': {message}' if message else ''}")
    try:
        db.add(
            AppEvent(
                level=level,
                source=source,
                event=event[:80],
                user_id=user_id,
                analysis_id=analysis_id,
                message=message[:1000] if message else None,
                detail=detail,
            )
        )
        db.commit()
    except Exception as err:  # noqa: BLE001 - logging must never break the request
        db.rollback()
        print(f"[log] could not write event: {err}")


def error_detail(err: BaseException) -> dict:
    """An error as loggable fields: its type, message and the last lines of the traceback."""
    return {
        "name": type(err).__name__,
        "error": str(err),
        "stack": "".join(traceback.format_exception(err)[-4:])[-1500:],
    }
