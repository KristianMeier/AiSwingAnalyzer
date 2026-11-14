"""Checks in range and the 0-100 score (port of score.ts). Output keys match the TypeScript (camelCase)."""

import math

from .jsmath import js_round
from .reference_ranges import REFERENCE_RANGES, ReferenceRange


def deviation(value: float, ideal: tuple[float, float]) -> float:
    lo, hi = ideal
    if value < lo:
        return lo - value
    if value > hi:
        return value - hi
    return 0


def penalty_for(value: float, rng: ReferenceRange) -> float:
    if not math.isfinite(value):
        return 1
    return min(1, deviation(value, rng["ideal"]) / rng["tolerance"])


def calculate_score(metrics: dict, ranges: dict[str, ReferenceRange] = REFERENCE_RANGES) -> dict:
    """Deterministic score: 100 minus the weighted average penalty of the measured metrics; low confidence counts half."""
    low = set(metrics.get("lowConfidence") or [])
    weighted = 0.0
    total_weight = 0.0
    in_range = 0
    measured = 0
    items = []
    for metric, rng in ranges.items():
        value = metrics.get(metric)
        low_conf = metric in low
        penalty = None
        if value is not None:
            penalty = penalty_for(value, rng)
            weight = rng["weight"] * (0.5 if low_conf else 1)
            weighted += penalty * weight
            total_weight += weight
            measured += 1
            if penalty == 0:
                in_range += 1
        items.append(
            {
                "metric": metric,
                "label": rng["label"],
                "value": value,
                "unit": rng["unit"],
                "ideal": list(rng["ideal"]),
                "penalty": None if penalty is None else js_round(penalty * 100) / 100,
                "lowConfidence": low_conf,
            }
        )
    score = 0 if total_weight == 0 else js_round(100 * (1 - weighted / total_weight))
    return {"score": max(0, min(100, score)), "checks": {"inRange": in_range, "measured": measured}, "items": items}


def status_label(item: dict) -> dict:
    if item["penalty"] is None:
        return {"text": "Not measurable", "tone": "muted"}
    if item["penalty"] == 0:
        return {"text": "In range", "tone": "good"}
    if item["lowConfidence"]:
        return {"text": "Check (estimate)", "tone": "close"}
    if item["penalty"] < 0.5:
        return {"text": "Close", "tone": "close"}
    return {"text": "Work on it", "tone": "bad"}
