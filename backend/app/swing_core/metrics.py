"""Swing measurements from MediaPipe Pose landmarks (port of metrics.ts).

Frames are dicts as the apps send them: {"idx", "width", "height", "landmarks": [{"x","y","z","visibility"}] | None}.
The result uses the same camelCase keys as the TypeScript, because it is stored and shown by the apps.
"""

import math

from .jsmath import js_sign, round1

LM = {
    "nose": 0,
    "leftEar": 7,
    "rightEar": 8,
    "leftShoulder": 11,
    "rightShoulder": 12,
    "leftElbow": 13,
    "rightElbow": 14,
    "leftWrist": 15,
    "rightWrist": 16,
    "leftHip": 23,
    "rightHip": 24,
    "leftKnee": 25,
    "rightKnee": 26,
    "leftAnkle": 27,
    "rightAnkle": 28,
}

MIN_VISIBILITY = 0.5
FACE_ON_RATIO = 0.45

DOWN_THE_LINE_ONLY_MESSAGE = (
    "This clip looks filmed from the front. SwingAnalyzer currently only works with down-the-line clips: "
    "film from behind you, looking down the target line, with your whole body in view."
)
NOT_VISIBLE_MESSAGE = "The golfer is not visible clearly enough. Film the whole body in good light."
NO_TOP_MESSAGE = "Could not find the top of your swing. Make sure the clip shows the whole swing."


class MeasurementError(ValueError):
    """The clip cannot be measured; the message is shown to the user."""


Point = tuple[float, float]


def _px(f: dict, i: int) -> Point:
    l = f["landmarks"][i]
    return (l["x"] * f["width"], l["y"] * f["height"])


def _vis(f: dict, *idx: int) -> float:
    lms = f.get("landmarks")
    vals = []
    for i in idx:
        v = 0.0
        if lms is not None and i < len(lms) and lms[i] is not None:
            v = lms[i].get("visibility", 0) or 0
        vals.append(v)
    return min(vals)


def _mid(a: Point, b: Point) -> Point:
    return ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)


def _dist(a: Point, b: Point) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def angle_at(a: Point, b: Point, c: Point) -> float:
    v1 = (a[0] - b[0], a[1] - b[1])
    v2 = (c[0] - b[0], c[1] - b[1])
    n = math.hypot(*v1) * math.hypot(*v2)
    if n == 0:
        return 0
    cos = min(1, max(-1, (v1[0] * v2[0] + v1[1] * v2[1]) / n))
    return (math.acos(cos) * 180) / math.pi


def tilt_from_vertical(bottom: Point, top: Point) -> float:
    dx = top[0] - bottom[0]
    dy = bottom[1] - top[1]
    return (math.atan2(abs(dx), dy) * 180) / math.pi


def _is_valid(f: dict) -> bool:
    lms = f.get("landmarks")
    if not lms or len(lms) < 33:
        return False
    torso = _vis(f, LM["leftShoulder"], LM["rightShoulder"], LM["leftHip"], LM["rightHip"]) >= MIN_VISIBILITY
    hand = max(_vis(f, LM["leftWrist"]), _vis(f, LM["rightWrist"])) >= MIN_VISIBILITY
    return torso and hand


def _shoulder_mid(f: dict) -> Point:
    return _mid(_px(f, LM["leftShoulder"]), _px(f, LM["rightShoulder"]))


def _hip_mid(f: dict) -> Point:
    return _mid(_px(f, LM["leftHip"]), _px(f, LM["rightHip"]))


def _torso_length(f: dict) -> float:
    return _dist(_hip_mid(f), _shoulder_mid(f)) or 1


def _spine_tilt(f: dict) -> float:
    return tilt_from_vertical(_hip_mid(f), _shoulder_mid(f))


def _hand_y(f: dict) -> float:
    lms = f["landmarks"]
    lv = lms[LM["leftWrist"]]["visibility"]
    rv = lms[LM["rightWrist"]]["visibility"]
    if lv >= MIN_VISIBILITY and rv >= MIN_VISIBILITY:
        return (_px(f, LM["leftWrist"])[1] + _px(f, LM["rightWrist"])[1]) / 2
    return _px(f, LM["leftWrist"] if lv >= rv else LM["rightWrist"])[1]


def _head_point(f: dict) -> Point:
    if _vis(f, LM["leftEar"], LM["rightEar"]) >= MIN_VISIBILITY:
        return _mid(_px(f, LM["leftEar"]), _px(f, LM["rightEar"]))
    if _vis(f, LM["leftEar"]) >= MIN_VISIBILITY:
        return _px(f, LM["leftEar"])
    if _vis(f, LM["rightEar"]) >= MIN_VISIBILITY:
        return _px(f, LM["rightEar"])
    return _px(f, LM["nose"])


def _head_rel_hips(f: dict) -> Point:
    h = _head_point(f)
    hips = _hip_mid(f)
    return (h[0] - hips[0], h[1] - hips[1])


def _feet_point(f: dict) -> Point | None:
    ankles = [i for i in (LM["leftAnkle"], LM["rightAnkle"]) if _vis(f, i) >= MIN_VISIBILITY]
    if not ankles:
        return None
    pts = [_px(f, i) for i in ankles]
    # Same summation order as the TypeScript reduce, so the floats match exactly.
    sx = 0.0
    sy = 0.0
    for p in pts:
        sx += p[0]
        sy += p[1]
    return (sx / len(pts), sy / len(pts))


def _shift_from_feet(a: dict, b: dict, point) -> float | None:
    fa = _feet_point(a)
    fb = _feet_point(b)
    if fa is None or fb is None:
        return None
    return point(b)[0] - fb[0] - (point(a)[0] - fa[0])


def detect_camera_view(address: dict) -> str:
    shoulder_width = _dist(_px(address, LM["leftShoulder"]), _px(address, LM["rightShoulder"]))
    return "face-on" if shoulder_width / _torso_length(address) >= FACE_ON_RATIO else "down-the-line"


def find_key_frames(valid: list[dict]) -> dict:
    if not valid:
        raise MeasurementError("No frames with a clearly visible golfer")
    ys = [_hand_y(f) for f in valid]
    address_y = ys[0]
    torso = _torso_length(valid[0])

    top_pos = 0
    for i in range(1, len(valid)):
        if ys[i] < ys[top_pos]:
            top_pos = i
        rise = address_y - ys[top_pos]
        dropped_back = ys[i] - ys[top_pos]
        if rise > 0.3 * torso and dropped_back > 0.5 * rise:
            break

    address_pos = 0
    if top_pos > 0:
        lowest_before = max(ys[:top_pos])
        for i in range(top_pos):
            if ys[i] >= lowest_before - 0.1 * torso:
                address_pos = i

    impact_pos = top_pos
    for i in range(top_pos + 1, len(valid)):
        if ys[i] > ys[impact_pos]:
            impact_pos = i
        elif ys[i] < ys[impact_pos] - 0.5 * torso:
            break

    return {
        "address": valid[address_pos]["idx"],
        "top": valid[top_pos]["idx"],
        "impact": valid[impact_pos]["idx"],
        "finish": valid[-1]["idx"],
    }


def _knee_flex(f: dict) -> float | None:
    legs = [
        (LM["leftHip"], LM["leftKnee"], LM["leftAnkle"]),
        (LM["rightHip"], LM["rightKnee"], LM["rightAnkle"]),
    ]
    best = sorted(legs, key=lambda leg: -_vis(f, *leg))[0]  # stable, like Array.sort
    if _vis(f, *best) < MIN_VISIBILITY:
        return None
    return 180 - angle_at(_px(f, best[0]), _px(f, best[1]), _px(f, best[2]))


def compute_metrics(frames: list[dict], handedness: str) -> dict:
    sorted_frames = sorted(frames, key=lambda f: f["idx"])
    valid = [f for f in sorted_frames if _is_valid(f)]
    if len(valid) < 3:
        raise MeasurementError(NOT_VISIBLE_MESSAGE)
    key = find_key_frames(valid)
    for f in reversed(sorted_frames):
        if (
            f["idx"] >= key["impact"]
            and f.get("landmarks")
            and _vis(f, LM["leftShoulder"], LM["rightShoulder"], LM["leftHip"], LM["rightHip"]) >= MIN_VISIBILITY
        ):
            key["finish"] = f["idx"]
            break
    by_idx = {f["idx"]: f for f in valid}
    address = by_idx[key["address"]]
    top = by_idx[key["top"]]
    if key["top"] == key["address"]:
        raise MeasurementError(NO_TOP_MESSAGE)

    impact = by_idx[key["impact"]]
    camera_view = detect_camera_view(address)
    if camera_view != "down-the-line":
        raise MeasurementError(DOWN_THE_LINE_ONLY_MESSAGE)
    del handedness  # down the line every check is the same for left- and right-handed golfers
    tilt_address = _spine_tilt(address)
    tilt_top = _spine_tilt(top)
    torso = _torso_length(address)

    fa, ft = _feet_point(address), _feet_point(top)
    if fa is not None and ft is not None:
        ha, ht = _head_point(address), _head_point(top)
        head_shift = _dist((ha[0] - fa[0], ha[1] - fa[1]), (ht[0] - ft[0], ht[1] - ft[1]))
    else:
        head_shift = _dist(_head_rel_hips(address), _head_rel_hips(top))

    knee = _knee_flex(address)
    ball_dir = js_sign(_shoulder_mid(address)[0] - _hip_mid(address)[0]) or 1
    hip_shift = _shift_from_feet(address, impact, _hip_mid)

    return {
        "cameraView": camera_view,
        "spineTiltAddress": round1(tilt_address),
        "spineTiltTop": round1(tilt_top),
        "spineTiltChange": round1(abs(tilt_top - tilt_address)),
        "headDrift": round1((head_shift / torso) * 100),
        "kneeFlexAddress": None if knee is None else round1(knee),
        "leadArmAngleTop": None,
        "spineTiltChangeImpact": round1(abs(_spine_tilt(impact) - tilt_address)),
        "hipTowardBallImpact": None if hip_shift is None else round1(((hip_shift * ball_dir) / torso) * 100),
        "lowConfidence": [],
        "keyFrames": key,
        "validFrames": len(valid),
    }
