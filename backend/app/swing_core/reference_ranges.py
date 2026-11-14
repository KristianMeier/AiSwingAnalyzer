"""Reference ranges for the checks and the score (port of reference-ranges.ts). Keep the order: it is the order shown."""

from typing import TypedDict


class ReferenceRange(TypedDict):
    label: str
    unit: str
    ideal: tuple[float, float]
    tolerance: float
    weight: float
    phase: str
    explanation: str


REFERENCE_RANGES: dict[str, ReferenceRange] = {
    "spineTiltAddress": {
        "label": "Spine tilt at address",
        "unit": "°",
        "ideal": (25, 45),
        "tolerance": 20,
        "weight": 1,
        "phase": "address",
        "explanation": "Forward bend from vertical at address.",
    },
    "kneeFlexAddress": {
        "label": "Knee flex at address",
        "unit": "°",
        "ideal": (15, 30),
        "tolerance": 20,
        "weight": 1,
        "phase": "address",
        "explanation": "How much the knee is bent at address. 0° is a straight leg.",
    },
    "spineTiltChange": {
        "label": "Posture kept to the top",
        "unit": "°",
        "ideal": (0, 6),
        "tolerance": 15,
        "weight": 2,
        "phase": "backswing",
        "explanation": "Change in spine angle from address to the top. Less is better.",
    },
    "headDrift": {
        "label": "Head movement to the top",
        "unit": "% of torso",
        "ideal": (0, 30),
        "tolerance": 25,
        "weight": 2,
        "phase": "backswing",
        "explanation": "How far the head moves from address to the top, measured against the feet. Some movement is normal.",
    },
    "spineTiltChangeImpact": {
        "label": "Posture kept to impact",
        "unit": "°",
        "ideal": (0, 8),
        "tolerance": 15,
        "weight": 3,
        "phase": "impact",
        "explanation": "Change in spine angle from address to impact. A big change usually means standing up (early extension).",
    },
    "hipTowardBallImpact": {
        "label": "Hips towards the ball at impact",
        "unit": "% of torso",
        "ideal": (-40, 8),
        "tolerance": 20,
        "weight": 3,
        "phase": "impact",
        "explanation": "How far the hips move towards the ball from address to impact (early extension).",
    },
}

REFERENCE_RANGES_DISCLAIMER = (
    "The checks compare your measurements with approximate reference ranges. They are not scientifically validated, "
    "and a single 2D camera can only estimate angles. Treat them as a rough guide, not a verdict."
)
