"""Rate limiting: at most N requests of one kind per time window, e.g. 20 login attempts per 15 minutes per IP.

The count lives in the database (table rate_limit_hits), because Vercel runs several copies of the backend at once;
counters in memory would not add up across them.
"""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.db.models import RateLimitHit


@dataclass(frozen=True)
class Rule:
    limit: int
    window: timedelta


RULES = {
    "auth": Rule(limit=20, window=timedelta(minutes=15)),  # login and sign-up, per IP address
    "guest": Rule(limit=5, window=timedelta(hours=24)),  # new guests, per IP address
    "upload": Rule(limit=10, window=timedelta(hours=1)),  # new analyses, per user
    "analysis": Rule(limit=10, window=timedelta(hours=1)),  # Claude analyses, per user
    "chat": Rule(limit=60, window=timedelta(hours=1)),  # chat messages, per user
}


def allow(db: Session, key: str, rule: Rule, now: datetime | None = None) -> bool:
    """Count this request under `key` and say whether it is within the limit."""
    now = now or datetime.now(UTC)
    since = now - rule.window
    # Forget hits older than the window, so the table stays small.
    db.execute(delete(RateLimitHit).where(RateLimitHit.key == key, RateLimitHit.created_at < since))
    recent = db.scalar(select(func.count()).where(RateLimitHit.key == key, RateLimitHit.created_at >= since)) or 0
    if recent >= rule.limit:
        db.commit()
        return False
    db.add(RateLimitHit(key=key, created_at=now))
    db.commit()
    return True
