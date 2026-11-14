"""Analyses: start one, finish it, read it, list them, and chat about one.

Same addresses and JSON as the original API, so the iPhone app works unchanged.
"""

import re
import uuid
from typing import Literal

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, field_validator

from app.api.deps import DB, CurrentUser
from app.api.errors import api_error
from app.services import chat
from app.services.analyses import (
    FrameInfo,
    QuotaError,
    create_analysis,
    get_owned_analysis,
    list_analyses,
    release_stale_analyses,
)
from app.services.analysis_view import get_analysis_view
from app.services.complete import CompleteError, complete_analysis
from app.services.credits import spend_credit
from app.services.log import error_detail, log_event
from app.services.rate_limit import RULES, allow
from app.services.storage import get_storage
from app.swing_core.quota import CREDITS_PER_PURCHASE, MAX_FRAME_EDGE, MAX_FRAMES

router = APIRouter()


# --- What the apps send (FastAPI checks it before the route runs) --------------------------------------------------


class FrameIn(BaseModel):
    width: int = Field(ge=16, le=MAX_FRAME_EDGE)
    height: int = Field(ge=16, le=MAX_FRAME_EDGE)
    timeMs: int | None = Field(default=None, ge=0, le=10_000)


class CreateAnalysis(BaseModel):
    mode: Literal["auto", "free", "paid"] = "auto"
    handedness: Literal["right", "left"] = "right"
    clipName: str | None = Field(default=None, max_length=120)  # the video's file name, never the video
    frames: list[FrameIn] = Field(min_length=3, max_length=MAX_FRAMES)

    @field_validator("clipName")
    @classmethod
    def safe_name(cls, value: str | None) -> str | None:
        if not value:
            return None
        return re.sub(r"[^\w.\- ]", "", value).strip() or None


class Landmark(BaseModel):
    x: float
    y: float
    z: float
    visibility: float


class Pose(BaseModel):
    idx: int = Field(ge=0, le=MAX_FRAMES - 1)
    landmarks: list[Landmark] | None = Field(default=None, min_length=33, max_length=33)


class CompleteBody(BaseModel):
    # Left out only when retrying a failed Claude step: the server then reuses the saved measurements.
    poses: list[Pose] | None = Field(default=None, min_length=1, max_length=MAX_FRAMES)


class ChatBody(BaseModel):
    message: str = Field(min_length=1, max_length=2000)

    @field_validator("message")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Message is empty.")
        return value.strip()


# --- Routes ------------------------------------------------------------------------------------------------------


@router.post("/api/analyses", status_code=201)
def start_analysis(body: CreateAnalysis, user: CurrentUser, db: DB) -> dict:
    """Step 6: check the quota, take the credit, hand out one upload link per image."""
    if not allow(db, f"upload:{user.id}", RULES["upload"]):
        raise api_error(429, "Too many analyses in a short time. Please wait a little.")
    storage = get_storage()

    # Analyses that never finished give their credit (or the free analysis) back first.
    stale = release_stale_analyses(db, user.id)
    for stale_id in stale["ids"]:
        storage.delete_prefix(f"{user.id}/{stale_id}/")
    if stale["ids"]:
        log_event(
            db, "warn", "analysis.stale_released", user_id=user.id,
            message=f"{len(stale['ids'])} unfinished analysis(es) removed, {stale['refunded']} credit(s) refunded",
        )
        db.refresh(user)

    frames_info = [FrameInfo(f.width, f.height, f.timeMs) for f in body.frames]
    try:
        analysis, frames = create_analysis(db, user, body.mode, body.handedness, frames_info, body.clipName)
    except QuotaError as err:
        raise api_error(402, str(err)) from err
    uploads = [{"idx": f.idx, "url": storage.signed_upload_url(f.storage_key)} for f in frames]
    return {"id": str(analysis.id), "kind": analysis.kind, "uploads": uploads}


@router.get("/api/analyses")
def get_analyses(user: CurrentUser, db: DB) -> dict:
    rows = list_analyses(db, user.id)
    return {
        "analyses": [
            {"id": str(a.id), "kind": a.kind, "status": a.status, "score": a.score, "createdAt": a.created_at.isoformat()}
            for a in rows
        ]
    }


@router.get("/api/analyses/{analysis_id}")
def get_analysis(analysis_id: uuid.UUID, user: CurrentUser, db: DB) -> dict:
    view = get_analysis_view(db, user.id, analysis_id)
    if view is None:
        raise api_error(404, "Analysis not found.")
    return view


@router.post("/api/analyses/{analysis_id}/complete")
def finish_analysis(analysis_id: uuid.UUID, body: CompleteBody, user: CurrentUser, db: DB) -> dict:
    """Steps 8-12: check the images, measure, ask Claude, save."""
    if not allow(db, f"analysis:{user.id}", RULES["analysis"]):
        raise api_error(429, "Too many analyses in a short time. Please wait a little.")
    poses = [p.model_dump() for p in body.poses] if body.poses is not None else None
    try:
        complete_analysis(db, user.id, analysis_id, poses)
    except CompleteError as err:
        raise api_error(err.status, str(err)) from err
    except Exception as err:
        db.rollback()
        log_event(db, "error", "analysis.crashed", user_id=user.id, analysis_id=analysis_id,
                  message=str(err), detail=error_detail(err))
        raise api_error(500, "Something went wrong while analysing. Please try again.") from err
    return {"id": str(analysis_id), "status": "complete"}


@router.post("/api/analyses/{analysis_id}/chat")
def chat_about_analysis(analysis_id: uuid.UUID, body: ChatBody, user: CurrentUser, db: DB) -> StreamingResponse:
    """One message to the AI coach (1 credit). The answer streams back as plain text."""
    if not allow(db, f"chat:{user.id}", RULES["chat"]):
        raise api_error(429, "Too many messages in a short time. Please wait a little.")
    analysis = get_owned_analysis(db, user.id, analysis_id)
    if analysis is None:
        raise api_error(404, "Analysis not found.")
    if analysis.status != "complete":
        raise api_error(409, "The analysis must be finished before you can chat about it.")
    if not spend_credit(db, user.id):
        raise api_error(402, f"Chat needs credits. Get {CREDITS_PER_PURCHASE} more to keep chatting.")
    return StreamingResponse(
        chat.answer(db, user.id, analysis, body.message),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
