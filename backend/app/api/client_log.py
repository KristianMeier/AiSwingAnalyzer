"""Failures the apps see (an upload rejected by storage, a timeout) are reported here, so they show up in the
diagnostic log even when they never reached our server code."""

import json
import uuid
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field, ValidationError

from app.api.deps import DB, CurrentUser
from app.api.errors import api_error
from app.services.log import log_event
from app.services.rate_limit import Rule, allow

router = APIRouter()


class ClientLog(BaseModel):
    stage: Literal["read", "frames", "pose", "create", "upload", "analyse", "chat", "report", "other"]
    message: str = Field(max_length=500)
    status: int | None = Field(default=None, ge=0, le=999)
    analysisId: uuid.UUID | None = None
    detail: dict | None = None


@router.post("/api/client-log")
async def client_log(request: Request, user: CurrentUser, db: DB) -> dict:
    if not allow(db, f"client-log:{user.id}", Rule(limit=30, window=timedelta(hours=1))):
        raise api_error(429, "Too many log entries.")
    raw = await request.body()
    if len(raw) > 8000:
        raise api_error(413, "Too large.")
    try:
        entry = ClientLog.model_validate(json.loads(raw or b"null"))
    except (ValueError, ValidationError):
        raise api_error(400, "Invalid log entry.") from None
    detail = {"status": entry.status, "userAgent": (request.headers.get("user-agent") or "")[:200], **(entry.detail or {})}
    log_event(
        db, "error", f"client.{entry.stage}_failed", source="client",
        user_id=user.id, analysis_id=entry.analysisId, message=entry.message, detail=detail,
    )
    return {"logged": True}
