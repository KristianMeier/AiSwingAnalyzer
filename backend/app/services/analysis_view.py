"""Everything the result page needs about one analysis, in the same JSON shape as the original API
(the iPhone app reads it), with short-lived links to the images."""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import ChatMessage, Frame
from app.services import tour_pro
from app.services.analyses import get_owned_analysis
from app.services.analysis_result import youtube_search_url
from app.services.storage import get_storage
from app.swing_core.score import calculate_score

LABELS = {"address": "Address", "top": "Top of swing", "impact": "Impact", "finish": "Finish"}


def _position_of(idx: int, keys: dict | None, kind: str) -> str:
    """Which position a frame shows (a free analysis only shows the top)."""
    if not keys or kind == "free" or idx == keys["top"]:
        return "top"
    for name in ("address", "impact", "finish"):
        if idx == keys[name]:
            return name
    return "top"


def get_analysis_view(db: Session, user_id: uuid.UUID, analysis_id: uuid.UUID) -> dict | None:
    analysis = get_owned_analysis(db, user_id, analysis_id)
    if analysis is None:
        return None
    metrics = analysis.metrics
    keys = metrics["keyFrames"] if metrics else None
    wanted = set()
    if keys:
        wanted = {keys["top"]} if analysis.kind == "free" else {keys["address"], keys["top"], keys["impact"], keys["finish"]}
    comments = {c["frame"]: c["comment"] for c in (analysis.result or {}).get("frame_comments", [])}

    storage = get_storage()
    key_frames = []
    for f in db.scalars(select(Frame).where(Frame.analysis_id == analysis.id).order_by(Frame.idx)):
        if f.idx not in wanted:
            continue
        name = _position_of(f.idx, keys, analysis.kind)
        key_frames.append(
            {
                "idx": f.idx,
                "name": name,
                "label": LABELS[name],
                "comment": comments.get(name),
                "url": storage.signed_view_url(f.storage_key),
                "proUrl": tour_pro.frame_url(name),
            }
        )

    score = calculate_score(metrics) if metrics else None
    pro = tour_pro.reference()
    result = None
    if analysis.result:
        result = {
            "summary": analysis.result["summary"],
            "issues": [
                {
                    "title": i["title"],
                    "severity": i["severity"],
                    "why": i["why"],
                    # Drills are part of the full analysis; the free one gets none.
                    "drill": (
                        {**i["drill"], "youtube_url": youtube_search_url(i["drill"]["youtube_query"])}
                        if analysis.kind == "paid"
                        else None
                    ),
                }
                for i in sorted(analysis.result["issues"], key=lambda i: -i["severity"])
            ],
        }
    messages = db.scalars(select(ChatMessage).where(ChatMessage.analysis_id == analysis.id).order_by(ChatMessage.created_at))
    return {
        "id": str(analysis.id),
        "kind": analysis.kind,
        "status": analysis.status,
        "error": analysis.error,
        "handedness": analysis.handedness,
        "score": analysis.score,
        "breakdown": score["items"] if score else [],
        "checks": score["checks"] if score else None,
        "metrics": metrics,
        "topFrameIndex": analysis.top_frame_index,
        "model": analysis.model,
        "createdAt": analysis.created_at.isoformat(),
        "result": result,
        "keyFrames": key_frames,
        "proName": pro["name"] if pro else None,
        "proValues": {i["metric"]: i["value"] for i in calculate_score(pro["metrics"])["items"]} if pro else {},
        "messages": [
            {"id": str(m.id), "role": m.role, "content": m.content, "createdAt": m.created_at.isoformat()} for m in messages
        ],
    }
