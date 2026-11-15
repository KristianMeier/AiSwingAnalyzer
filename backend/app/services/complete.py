"""Finish an analysis once the images are uploaded (steps 8-12 in docs/HOW-IT-WORKS.md):

1. check the uploaded images (all there, not too big, real JPEGs),
2. measure the swing again from the body points (our own numbers, not the app's),
3. ask Claude (the free analysis: the top of the swing only; a full one: the four positions, each next to the pro,
   plus three extra images from between them; all cut close around the golfer, so Claude sees more detail),
4. save the result.

If the clip cannot be used, the analysis is removed and its credit given back. If only Claude fails, the
measurements are kept and the user can retry the Claude step without paying again.
"""

import time
import uuid

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import Analysis, Frame
from app.services import tour_pro
from app.services.claude import ClaudeError, Image, get_claude
from app.services.crop import crop_box, crop_jpeg
from app.services.tempo import tempo as measure_tempo
from app.services.credits import refund_credit
from app.services.log import error_detail, log_event
from app.services.prompts import analysis_system_prompt, analysis_user_text
from app.services.storage import get_storage
from app.swing_core.metrics import MeasurementError, compute_metrics
from app.swing_core.quota import MAX_FRAME_BYTES, MAX_FRAMES
from app.swing_core.score import calculate_score


class CompleteError(Exception):
    """A problem the user should see, with the HTTP status code to answer with."""

    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def _is_jpeg(first_bytes: bytes) -> bool:
    """JPEG files start with the bytes FF D8 FF."""
    return first_bytes[:3] == b"\xff\xd8\xff"


def complete_analysis(db: Session, user_id: uuid.UUID, analysis_id: uuid.UUID, poses: list[dict] | None) -> None:
    """`poses` = [{"idx": 0, "landmarks": [...33 points...] or None}, ...]. None = retry of a failed Claude step."""
    analysis = db.scalar(select(Analysis).where(Analysis.id == analysis_id, Analysis.user_id == user_id))
    if analysis is None:
        raise CompleteError(404, "Analysis not found.")
    if analysis.status == "complete":
        return
    if analysis.status == "processing":
        raise CompleteError(409, "This analysis is already being processed.")

    started = time.monotonic()
    timings: dict[str, int] = {}

    def log(level: str, event: str, message: str | None, **detail) -> None:
        timings["totalMs"] = int((time.monotonic() - started) * 1000)
        log_event(
            db, level, event, user_id=user_id, analysis_id=analysis.id, message=message,
            detail={"kind": analysis.kind, "frames": analysis.frame_count, "retry": poses is None, "timings": timings, **detail},
        )

    frames = list(db.scalars(select(Frame).where(Frame.analysis_id == analysis.id).order_by(Frame.idx)))
    storage = get_storage()
    prefix = f"{user_id}/{analysis.id}/"

    def discard() -> None:
        """Remove an analysis that cannot be used, so the user does not lose the credit or the free analysis."""
        kind = analysis.kind
        db.delete(analysis)
        db.commit()
        storage.delete_prefix(prefix)
        if kind == "paid":
            refund_credit(db, user_id)

    # 1. Check the images.
    t = time.monotonic()
    try:
        stored = storage.count(prefix)
        if stored > MAX_FRAMES or stored > len(frames):
            raise CompleteError(400, "Too many images were uploaded.")
        for f in frames:
            size = storage.size(f.storage_key)
            if size is None:
                raise CompleteError(400, f"Image {f.idx + 1} was not uploaded. Please try again.")
            if size > MAX_FRAME_BYTES:
                raise CompleteError(400, f"Image {f.idx + 1} is too large.")
            if not _is_jpeg(storage.read(f.storage_key, first_bytes=3)):
                raise CompleteError(400, f"Image {f.idx + 1} is not a JPEG file.")
    except CompleteError as err:
        timings["verifyMs"] = int((time.monotonic() - t) * 1000)
        log("warn", "analysis.images_rejected", str(err))
        if analysis.status == "uploading":
            discard()
        raise
    timings["verifyMs"] = int((time.monotonic() - t) * 1000)

    # 2. Measure (on a retry, reuse the measurements saved the first time).
    by_idx = {f.idx: f for f in frames}
    if poses is None:
        if analysis.status != "failed" or not analysis.metrics:
            raise CompleteError(400, "Pose data is missing.")
        metrics = analysis.metrics
    else:
        frame_poses = [
            {"idx": p["idx"], "width": by_idx[p["idx"]].width, "height": by_idx[p["idx"]].height, "landmarks": p["landmarks"]}
            for p in poses
            if p["idx"] in by_idx
        ]
        try:
            metrics = compute_metrics(frame_poses, analysis.handedness)
        except MeasurementError as err:
            log("warn", "analysis.clip_rejected", str(err))
            discard()
            raise CompleteError(422, str(err)) from err
        # Keep the body points: they allow re-analysis later. Saved in one commit.
        t = time.monotonic()
        for p in poses:
            if p["idx"] in by_idx:
                by_idx[p["idx"]].landmarks = p["landmarks"]
        db.commit()
        timings["saveLandmarksMs"] = int((time.monotonic() - t) * 1000)
    score = calculate_score(metrics)

    # Claim the analysis, so two calls at the same time cannot both ask Claude (and pay twice).
    claimed = db.execute(
        update(Analysis)
        .where(Analysis.id == analysis.id, Analysis.status.in_(["uploading", "failed"]))
        .values(status="processing", error=None)
        .returning(Analysis.id)
    ).first()
    db.commit()
    if claimed is None:
        raise CompleteError(409, "This analysis is already being processed.")

    # 3. Ask Claude.
    keys = metrics["keyFrames"]
    if analysis.kind == "free":
        picks = [("top", keys["top"])]
    else:
        picks = []
        for name in ("address", "top", "impact", "finish"):
            if keys[name] not in [idx for _, idx in picks]:  # the same frame is sent only once
                picks.append((name, keys[name]))
    settings = get_settings()
    model = settings.analysis_model_free if analysis.kind == "free" else settings.analysis_model_paid
    pro = tour_pro.reference()

    # A full analysis also gets three images from between the key positions, so Claude can follow the movement.
    extras = _extra_frames(frames, keys) if analysis.kind == "paid" else []
    tempo = measure_tempo({name: by_idx[keys[name]].time_ms for name in ("address", "top", "impact")})
    try:
        t = time.monotonic()
        images: list[Image] = []
        for name, idx in picks:
            if pro:
                images.append(Image(f"{name}, tour pro", tour_pro.frame_jpeg(name)))
            images.append(Image(f"{name}, you", _golfer_jpeg(storage, by_idx[idx])))
        for label, idx in extras:
            images.append(Image(f"{label}, you", _golfer_jpeg(storage, by_idx[idx])))
        timings["readImagesMs"] = int((time.monotonic() - t) * 1000)
        t = time.monotonic()
        result = get_claude().analyse(
            model=model,
            system=analysis_system_prompt(analysis.kind, with_pro=pro is not None),
            user_text=analysis_user_text(
                metrics, score, [n for n, _ in picks], [label for label, _ in extras], pro["metrics"] if pro else None, tempo
            ),
            images=images,
            effort="medium" if analysis.kind == "free" else "high",
        )
        timings["claudeMs"] = int((time.monotonic() - t) * 1000)
    except Exception as err:  # noqa: BLE001 - keep the measurements, let the user retry
        message = str(err) if isinstance(err, ClaudeError) else "Something went wrong while analysing. Please try again."
        db.rollback()
        db.execute(
            update(Analysis)
            .where(Analysis.id == analysis.id)
            .values(status="failed", error=message, score=score["score"], metrics=metrics, top_frame_index=keys["top"])
        )
        db.commit()
        log("error", "analysis.ai_failed" if isinstance(err, ClaudeError) else "analysis.failed", message, model=model, **error_detail(err))
        raise CompleteError(502, message) from err

    # 4. Save.
    db.execute(
        update(Analysis)
        .where(Analysis.id == analysis.id)
        .values(status="complete", score=score["score"], metrics=metrics, top_frame_index=keys["top"], result=result, model=model)
    )
    db.commit()
    log("info", "analysis.completed", None, model=model, score=score["score"])



def _golfer_jpeg(storage, frame: Frame) -> bytes:
    """The stored image, cut close around the golfer (if the body points are known)."""
    jpeg = storage.read(frame.storage_key)
    if not frame.landmarks:
        return jpeg
    try:
        return crop_jpeg(jpeg, crop_box(frame.landmarks, frame.width, frame.height))
    except Exception:  # noqa: BLE001 - a picture that cannot be cut is sent whole, rather than failing the analysis
        return jpeg


def _extra_frames(frames: list[Frame], keys: dict) -> list[tuple[str, int]]:
    """Three frames between the key positions: halfway back, halfway down and in the follow-through.
    Each is the frame closest in time to the middle between two key positions (never one already used)."""
    timed = {f.idx: f.time_ms for f in frames}
    if any(timed.get(keys[k]) is None for k in ("address", "top", "impact", "finish")):
        return []
    used = {keys[k] for k in ("address", "top", "impact", "finish")}
    extras: list[tuple[str, int]] = []
    for label, a, b in (("halfway back", "address", "top"), ("halfway down", "top", "impact"), ("follow-through", "impact", "finish")):
        middle = (timed[keys[a]] + timed[keys[b]]) / 2
        candidates = [f for f in frames if f.idx not in used and f.time_ms is not None and timed[keys[a]] < f.time_ms < timed[keys[b]]]
        if candidates:
            best = min(candidates, key=lambda f: abs(f.time_ms - middle))
            used.add(best.idx)
            extras.append((label, best.idx))
    return extras
