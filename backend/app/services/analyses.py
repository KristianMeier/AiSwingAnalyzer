"""Analyses: start one (with the quota rules), find one, list them, and clean up unfinished ones.

The flow of one analysis is described in docs/HOW-IT-WORKS.md. This file covers step 6 (start) and the bookkeeping;
app/services/complete.py covers steps 8-12 (check images, measure, Claude).
"""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, exists, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.models import Analysis, Frame, Purchase, User
from app.swing_core.quota import QUOTA_MESSAGES, decide_kind

# An analysis that has not finished after this long counts as abandoned (the app was closed, the upload stopped).
STALE_AFTER = timedelta(minutes=10)


class QuotaError(Exception):
    """The user may not start this analysis (no credits, free analysis used). `code` tells the apps which case."""

    def __init__(self, code: str):
        super().__init__(QUOTA_MESSAGES[code])
        self.code = code


@dataclass
class FrameInfo:
    """What the app tells us about each image before uploading it."""

    width: int
    height: int
    time_ms: int | None = None


def frame_storage_key(user_id: uuid.UUID, analysis_id: uuid.UUID, idx: int) -> str:
    """Where an image is stored, e.g. "<user>/<analysis>/07.jpg"."""
    return f"{user_id}/{analysis_id}/{idx:02d}.jpg"


def create_analysis(
    db: Session,
    user: User,
    requested: str,
    handedness: str,
    frames: list[FrameInfo],
    clip_name: str | None,
) -> tuple[Analysis, list[Frame]]:
    """Start an analysis: decide free or paid, take the credit, and create one row per image.

    Raises QuotaError when the user may not start one.
    """
    has_used_free = db.scalar(select(exists().where(Analysis.user_id == user.id, Analysis.kind == "free")))
    decision = decide_kind(requested, bool(has_used_free), user.credits)
    if not decision["ok"]:
        raise QuotaError(decision["code"])
    kind = decision["kind"]

    try:
        if kind == "paid":
            # Take the credit in the same transaction as creating the analysis: both happen, or neither.
            spent = db.execute(
                update(User)
                .where(User.id == user.id, User.credits >= 1)
                .values(credits=User.credits - 1)
                .returning(User.id)
            ).first()
            if spent is None:
                raise QuotaError("NO_CREDITS")
        analysis = Analysis(
            user_id=user.id, kind=kind, handedness=handedness, frame_count=len(frames), clip_name=clip_name
        )
        db.add(analysis)
        db.flush()  # gives the analysis its id
        rows = [
            Frame(
                analysis_id=analysis.id,
                idx=i,
                width=f.width,
                height=f.height,
                time_ms=f.time_ms,
                storage_key=frame_storage_key(user.id, analysis.id, i),
            )
            for i, f in enumerate(frames)
        ]
        db.add_all(rows)
        db.commit()
        return analysis, rows
    except QuotaError:
        db.rollback()
        raise
    except IntegrityError as err:
        db.rollback()
        # Two free analyses started at the same moment: the database lets only one through.
        if "analyses_one_free_per_user" in str(err.orig):
            raise QuotaError("FREE_USED") from err
        raise


def release_stale_analyses(db: Session, user_id: uuid.UUID, now: datetime | None = None) -> dict:
    """Delete the user's analyses that never finished, and give their credits back (a stuck free analysis frees
    the free slot again). Returns the deleted ids, so their images can be deleted too."""
    cutoff = (now or datetime.now(UTC)) - STALE_AFTER
    stale = db.execute(
        delete(Analysis)
        .where(
            Analysis.user_id == user_id,
            Analysis.status.in_(["uploading", "processing"]),
            Analysis.created_at < cutoff,
        )
        .returning(Analysis.id, Analysis.kind)
    ).all()
    refund = sum(1 for s in stale if s.kind == "paid")
    if refund:
        db.execute(update(User).where(User.id == user_id).values(credits=User.credits + refund))
    db.commit()
    return {"ids": [s.id for s in stale], "refunded": refund, "freed_free": any(s.kind == "free" for s in stale)}


def get_owned_analysis(db: Session, user_id: uuid.UUID, analysis_id: uuid.UUID) -> Analysis | None:
    """The analysis, but only if it belongs to this user (otherwise None, as if it did not exist)."""
    return db.scalar(select(Analysis).where(Analysis.id == analysis_id, Analysis.user_id == user_id))


def keeps_all_analyses(db: Session, user_id: uuid.UUID) -> bool:
    """Accounts that have bought credits or used them keep every analysis; others see only their latest.
    (The original app looked only at purchases, so new accounts with starting credits lost older analyses.)"""
    bought = db.scalar(select(exists().where(Purchase.user_id == user_id)))
    used_credits = db.scalar(select(exists().where(Analysis.user_id == user_id, Analysis.kind == "paid")))
    return bool(bought or used_credits)


def list_analyses(db: Session, user_id: uuid.UUID) -> list[Analysis]:
    query = select(Analysis).where(Analysis.user_id == user_id).order_by(Analysis.created_at.desc())
    if not keeps_all_analyses(db, user_id):
        query = query.limit(1)
    return list(db.scalars(query))
