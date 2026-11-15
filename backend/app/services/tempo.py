"""Swing tempo: how long the backswing takes compared with the downswing (the famous "3 to 1").

Good players take about three times as long going back as coming down. A beginner is often closer to 2 to 1 or
less, because they rush the start of the downswing. We know when each image was taken, so the key frames give the
times: address to top is the backswing, top to impact is the downswing.

It is an estimate: images are about a tenth of a second apart in the backswing (closer in the downswing), so the
apps show it rounded, with "about".
"""

PRO_RATIO = 3.0


def tempo(times_ms: dict[str, int | None]) -> dict | None:
    """{"ratio", "backswingS", "downswingS", "proRatio"}, or None when the times are missing or make no sense."""
    address, top, impact = (times_ms.get(k) for k in ("address", "top", "impact"))
    if address is None or top is None or impact is None:
        return None
    back = (top - address) / 1000
    down = (impact - top) / 1000
    if back <= 0.15 or down <= 0.05:  # too short to be a real swing phase
        return None
    ratio = back / down
    if not 0.8 <= ratio <= 8:  # not a believable swing: do not show a made-up number
        return None
    return {"ratio": round(ratio, 1), "backswingS": round(back, 2), "downswingS": round(down, 2), "proRatio": PRO_RATIO}
