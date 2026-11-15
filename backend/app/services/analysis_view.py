"""Everything the result page needs about one analysis, as JSON for the apps, with short-lived links to the images.

New in this version (for the beginner-friendly result): headline, strengths, priorityFix, tips, practicePlan, tempo,
and per image a crop box and the skeleton. The older fields (breakdown, checks, result.issues …) are still there, so
the iPhone app already in TestFlight keeps working.
"""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import ChatMessage, Frame
from app.services import tour_pro
from app.services.analyses import get_owned_analysis
from app.services.analysis_result import youtube_search_url
from app.services.crop import crop_box, landmarks_in_box
from app.services.storage import get_storage
from app.services.tempo import tempo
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


def _drill(drill: dict | None, show: bool) -> dict | None:
    """A drill with its YouTube link. Drills are part of the full analysis; the free one gets none."""
    if not drill or not show:
        return None
    return {**drill, "youtube_url": youtube_search_url(drill["youtube_query"])}


def _result_view(result: dict | None, paid: bool) -> dict | None:
    """The analysis text in the new shape. Older results (summary + issues only) are shown as tips."""
    if not result:
        return None
    fix = result.get("priority_fix")
    tips = result.get("tips")
    if tips is None:  # an analysis made before the beginner format
        tips = [
            {"title": i["title"], "severity": i["severity"], "why": i["why"], "how_to_fix": "", "drill": i.get("drill")}
            for i in sorted(result.get("issues", []), key=lambda i: -i["severity"])
        ]
    priority = (
        {**fix, "drill": _drill(fix.get("drill"), paid)} if fix else None
    )
    tips_out = [{**t, "drill": _drill(t.get("drill"), paid)} for t in tips]
    # The old shape, for the app already in TestFlight: one list of issues, most important first.
    issues = []
    if priority:
        issues.append({"title": priority["title"], "severity": 3,
                       "why": f"{priority['what_is_happening']} {priority['why_it_matters']}".strip(), "drill": priority["drill"]})
    issues += [{"title": t["title"], "severity": t["severity"], "why": t["why"], "drill": t["drill"]} for t in tips_out]
    return {
        "headline": result.get("headline"),
        "summary": result["summary"],
        "strengths": result.get("strengths", []),
        "priorityFix": priority,
        "tips": tips_out,
        "practicePlan": result.get("practice_plan", []),
        "issues": issues,
    }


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
    all_frames = list(db.scalars(select(Frame).where(Frame.analysis_id == analysis.id).order_by(Frame.idx)))
    key_frames = []
    for f in all_frames:
        if f.idx not in wanted:
            continue
        name = _position_of(f.idx, keys, analysis.kind)
        box = crop_box(f.landmarks, f.width, f.height)
        key_frames.append(
            {
                "idx": f.idx,
                "name": name,
                "label": LABELS[name],
                "comment": comments.get(name),
                "url": storage.signed_view_url(f.storage_key),
                "proUrl": tour_pro.frame_url(name),
                "crop": box,  # the golfer's box, as fractions of the image
                "skeleton": landmarks_in_box(f.landmarks, box),  # 33 points [x, y, visibility] inside the box
                "width": f.width,
                "height": f.height,
            }
        )

    score = calculate_score(metrics) if metrics else None
    pro = tour_pro.reference()
    times = {f.idx: f.time_ms for f in all_frames}
    swing_tempo = tempo({k: times.get(keys[k]) for k in ("address", "top", "impact")}) if keys else None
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
        "tempo": swing_tempo,
        "topFrameIndex": analysis.top_frame_index,
        "model": analysis.model,
        "createdAt": analysis.created_at.isoformat(),
        "result": _result_view(analysis.result, analysis.kind == "paid"),
        "keyFrames": key_frames,
        "proName": pro["name"] if pro else None,
        "proValues": {i["metric"]: i["value"] for i in calculate_score(pro["metrics"])["items"]} if pro else {},
        "messages": [
            {"id": str(m.id), "role": m.role, "content": m.content, "createdAt": m.created_at.isoformat()} for m in messages
        ],
    }
