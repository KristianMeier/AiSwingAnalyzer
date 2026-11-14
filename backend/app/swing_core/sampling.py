"""Frame sampling plan (port of sampling.ts)."""

from .jsmath import js_round
from .quota import MAX_FRAMES

BASE_FRAMES = 20


def base_times(duration: float) -> list[float]:
    n = max(3, min(BASE_FRAMES, js_round(duration * 10)))
    return [((i + 0.5) * duration) / n for i in range(n)]


def downswing_times(times: list[float], top_pos: int, impact_pos: int, budget: int | None = None) -> list[float]:
    if budget is None:
        budget = MAX_FRAMES - len(times)
    if budget <= 0 or impact_pos <= top_pos:
        return []
    start = times[top_pos]
    end = times[min(impact_pos + 1, len(times) - 1)]
    if end <= start:
        return []
    step = (end - start) / (budget + 1)
    out: list[float] = []
    for j in range(1, budget + 1):
        t = start + j * step
        if all(abs(e - t) > 0.01 for e in times):
            out.append(t)
    return out
