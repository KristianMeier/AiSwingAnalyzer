"""JavaScript number behaviour where Python differs, so both implementations round the same way."""

import math


def js_round(x: float) -> int:
    """Math.round: halves round towards +infinity (Python's round() rounds halves to even)."""
    return math.floor(x + 0.5)


def round1(x: float) -> float:
    """Math.round(x * 10) / 10"""
    return js_round(x * 10) / 10


def js_sign(x: float) -> int:
    return 0 if x == 0 else (1 if x > 0 else -1)
