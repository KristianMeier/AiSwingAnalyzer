"""Limits and quota rules (port of quota.ts)."""

from typing import Literal

AnalysisKind = Literal["free", "paid"]
RequestedKind = Literal["free", "paid", "auto"]

CREDITS_PER_PURCHASE = 10
PREMIUM_PRICE = "€1"
APPLE_CREDIT_PRODUCTS: dict[str, int] = {"credits_10": CREDITS_PER_PURCHASE}
STARTING_CREDITS = 5
GUEST_CREDITS = 1  # someone trying the app without an account gets one full analysis

QUOTA_MESSAGES = {
    "FREE_USED": "You have already used your free analysis. Buy Premium to analyse more swings.",
    "NO_CREDITS": f"You have no credits left. Buy Premium to get {CREDITS_PER_PURCHASE} more.",
    "NEEDS_PREMIUM": "You have used your free analysis. Buy Premium to analyse more swings.",
}

MAX_FRAMES = 30
MAX_FRAME_BYTES = 1_500_000
MAX_FRAME_EDGE = 1280
MAX_VIDEO_SECONDS = 3.0
VIDEO_TOO_LONG_MESSAGE = "Videos can be at most 3 seconds long. Please choose a shorter clip."


def decide_kind(requested: RequestedKind, has_used_free: bool, credits: int) -> dict:
    """{"ok": True, "kind": ...} or {"ok": False, "code": ..., "message": ...}"""
    if requested == "paid":
        return {"ok": True, "kind": "paid"} if credits >= 1 else _no("NO_CREDITS")
    if requested == "free":
        return _no("FREE_USED") if has_used_free else {"ok": True, "kind": "free"}
    if credits >= 1:
        return {"ok": True, "kind": "paid"}
    if not has_used_free:
        return {"ok": True, "kind": "free"}
    return _no("NEEDS_PREMIUM")


def _no(code: str) -> dict:
    return {"ok": False, "code": code, "message": QUOTA_MESSAGES[code]}
