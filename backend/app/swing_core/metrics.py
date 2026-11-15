"""Swing measurements: from body points in each image to the six checks.

What comes in
-------------
A list of frames (still images from the video), as the apps send them:

    {"idx": 4, "width": 720, "height": 1280,
     "landmarks": [{"x": 0.51, "y": 0.32, "z": -0.1, "visibility": 0.98}, ... 33 points ...]}

Each landmark is one point on the body found by MediaPipe. `x` and `y` are fractions of the image (0 = left/top,
1 = right/bottom), so `y` grows *downwards*. `visibility` (0..1) says how sure MediaPipe is that the point is visible.
`landmarks` is None when no person was found.

What goes out
-------------
A dict with the six measurements, the four key frames and a few extras (see `compute_metrics`), using the same
camelCase names as the TypeScript version, because the apps show and store them.

How it works, in four steps
---------------------------
1. Keep the frames where the body and at least one hand are clearly visible.
2. Find the four key frames from the height of the hands:

       hands  │     top
       high   │    ╱    ╲
              │   ╱      ╲         ╱ finish
       hands  │__╱        ╲_______╱
       low    │ address   impact
              └──────────────────────────▶ time

3. Check the clip was filmed from behind (down the line); reject it otherwise.
4. Measure the six checks with simple geometry on the body points.

Why this file looks the way it does
-----------------------------------
It is a line-by-line copy of `packages/swing-core/src/metrics.ts`, which the web app and the iPhone app use. The
tests (`tests/test_swing_core_golden.py`) require both to give *exactly* the same numbers, so the code follows the
TypeScript closely, even where Python could be shorter. Change the TypeScript first, then this file.
"""

import math

from .jsmath import js_sign, round1

# MediaPipe numbers its 33 body points. These are the ones we use. "left" and "right" are the person's own sides
# (the golfer's left shoulder), not the left and right of the image.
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

# A point counts as "visible" when MediaPipe is at least 50 % sure.
MIN_VISIBILITY = 0.5

# Seen from the front, the shoulders look wide; seen from behind (down the line), one shoulder hides the other and they
# look narrow. If the shoulder width is at least 45 % of the torso length, the clip was filmed from the front.
FACE_ON_RATIO = 0.45

# Messages shown to the user when a clip cannot be measured.
DOWN_THE_LINE_ONLY_MESSAGE = (
    "This clip looks filmed from the front. AI Swing Analyzer currently only works with down-the-line clips: "
    "film from behind you, looking down the target line, with your whole body in view."
)
NOT_VISIBLE_MESSAGE = "The golfer is not visible clearly enough. Film the whole body in good light."
NO_TOP_MESSAGE = "Could not find the top of your swing. Make sure the clip shows the whole swing."


class MeasurementError(ValueError):
    """The clip cannot be measured. The message is meant for the user."""


# A point in pixels: (x, y). y grows downwards, like in the image.
Point = tuple[float, float]


# ---------------------------------------------------------------------------------------------------------------------
# Small helpers: reading points from a frame, and basic geometry
# ---------------------------------------------------------------------------------------------------------------------


def _px(f: dict, i: int) -> Point:
    """Body point number `i` in pixels. Pixels (not fractions) keep angles right in tall, narrow phone videos."""
    l = f["landmarks"][i]
    return (l["x"] * f["width"], l["y"] * f["height"])


def _vis(f: dict, *idx: int) -> float:
    """How visible the *least* visible of the given points is (0 when a point is missing)."""
    lms = f.get("landmarks")
    vals = []
    for i in idx:
        v = 0.0
        if lms is not None and i < len(lms) and lms[i] is not None:
            v = lms[i].get("visibility", 0) or 0
        vals.append(v)
    return min(vals)


def _mid(a: Point, b: Point) -> Point:
    """The point halfway between a and b (e.g. between the two shoulders)."""
    return ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)


def _dist(a: Point, b: Point) -> float:
    """Straight-line distance between two points, in pixels."""
    return math.hypot(a[0] - b[0], a[1] - b[1])


def angle_at(a: Point, b: Point, c: Point) -> float:
    """The angle at corner b between the lines b→a and b→c, in degrees (0..180).

    Used for the knee: a = hip, b = knee, c = ankle. A straight leg gives 180°.
    """
    v1 = (a[0] - b[0], a[1] - b[1])
    v2 = (c[0] - b[0], c[1] - b[1])
    n = math.hypot(*v1) * math.hypot(*v2)
    if n == 0:
        return 0
    cos = min(1, max(-1, (v1[0] * v2[0] + v1[1] * v2[1]) / n))
    return (math.acos(cos) * 180) / math.pi


def tilt_from_vertical(bottom: Point, top: Point) -> float:
    """How far the line from `bottom` up to `top` leans away from straight up, in degrees.

    Used for the spine: bottom = middle of the hips, top = middle of the shoulders.

        upright: 0°        bent forward: ~35°
            ●  shoulders          ●
            │                    ╱
            │                   ╱
            ●  hips            ●
    """
    dx = top[0] - bottom[0]
    dy = bottom[1] - top[1]  # flipped, because image y grows downwards
    return (math.atan2(abs(dx), dy) * 180) / math.pi


# ---------------------------------------------------------------------------------------------------------------------
# Body parts we measure from
# ---------------------------------------------------------------------------------------------------------------------


def _is_valid(f: dict) -> bool:
    """A frame is usable when the torso (both shoulders and hips) and at least one hand are clearly visible."""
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
    """Hips to shoulders, in pixels. Movements are divided by this, so a golfer filmed close up or far away gives the
    same percentage. `or 1` avoids dividing by zero if the points coincide."""
    return _dist(_hip_mid(f), _shoulder_mid(f)) or 1


def _spine_tilt(f: dict) -> float:
    """The forward bend of the upper body: the hips-to-shoulders line against vertical."""
    return tilt_from_vertical(_hip_mid(f), _shoulder_mid(f))


def _hand_y(f: dict) -> float:
    """How high the hands are (in pixels from the top, so a *smaller* number means *higher* hands).

    Both hands hold the grip, so either wrist will do. From behind, one wrist is often hidden by the body, so we use
    both when both are visible, otherwise the better-visible one.
    """
    lms = f["landmarks"]
    lv = lms[LM["leftWrist"]]["visibility"]
    rv = lms[LM["rightWrist"]]["visibility"]
    if lv >= MIN_VISIBILITY and rv >= MIN_VISIBILITY:
        return (_px(f, LM["leftWrist"])[1] + _px(f, LM["rightWrist"])[1]) / 2
    return _px(f, LM["leftWrist"] if lv >= rv else LM["rightWrist"])[1]


def _head_point(f: dict) -> Point:
    """Where the head is: the middle of the ears (steady while the head turns), else one ear, else the nose."""
    if _vis(f, LM["leftEar"], LM["rightEar"]) >= MIN_VISIBILITY:
        return _mid(_px(f, LM["leftEar"]), _px(f, LM["rightEar"]))
    if _vis(f, LM["leftEar"]) >= MIN_VISIBILITY:
        return _px(f, LM["leftEar"])
    if _vis(f, LM["rightEar"]) >= MIN_VISIBILITY:
        return _px(f, LM["rightEar"])
    return _px(f, LM["nose"])


def _head_rel_hips(f: dict) -> Point:
    """The head's position measured from the hips (used when the feet are not visible)."""
    h = _head_point(f)
    hips = _hip_mid(f)
    return (h[0] - hips[0], h[1] - hips[1])


def _feet_point(f: dict) -> Point | None:
    """The middle of the visible ankles, or None if neither is visible.

    The feet stay planted until the finish. Measuring movement *relative to the feet* means a shaky handheld phone
    does not count as the golfer moving.
    """
    ankles = [i for i in (LM["leftAnkle"], LM["rightAnkle"]) if _vis(f, i) >= MIN_VISIBILITY]
    if not ankles:
        return None
    pts = [_px(f, i) for i in ankles]
    # Added up in the same order as the TypeScript, so the decimals match exactly.
    sx = 0.0
    sy = 0.0
    for p in pts:
        sx += p[0]
        sy += p[1]
    return (sx / len(pts), sy / len(pts))


def _shift_from_feet(a: dict, b: dict, point) -> float | None:
    """How far a body point moved sideways between frame a and frame b, measured against the feet (pixels)."""
    fa = _feet_point(a)
    fb = _feet_point(b)
    if fa is None or fb is None:
        return None
    return point(b)[0] - fb[0] - (point(a)[0] - fa[0])


# ---------------------------------------------------------------------------------------------------------------------
# Camera angle and key frames
# ---------------------------------------------------------------------------------------------------------------------


def detect_camera_view(address: dict) -> str:
    """"face-on" (filmed from the front) or "down-the-line" (from behind), from how wide the shoulders look."""
    shoulder_width = _dist(_px(address, LM["leftShoulder"]), _px(address, LM["rightShoulder"]))
    return "face-on" if shoulder_width / _torso_length(address) >= FACE_ON_RATIO else "down-the-line"


def find_key_frames(valid: list[dict]) -> dict:
    """Find address, top, impact and finish from the height of the hands (frames must be in time order).

    - top:     the highest the hands get in the backswing. We stop looking once the hands have come back down at
               least half way, so a high finish is never mistaken for the top.
    - address: the last frame before the hands start moving up (skips waggles at the start of the clip).
    - impact:  the lowest the hands get after the top, before they rise into the finish.
    - finish:  the last frame (adjusted later in compute_metrics).
    """
    if not valid:
        raise MeasurementError("No frames with a clearly visible golfer")
    ys = [_hand_y(f) for f in valid]  # hand height per frame; smaller = higher
    address_y = ys[0]
    torso = _torso_length(valid[0])

    # Top: keep the highest point so far; stop when the hands have risen a fair bit (30 % of the torso) and then
    # dropped back by more than half of that rise.
    top_pos = 0
    for i in range(1, len(valid)):
        if ys[i] < ys[top_pos]:
            top_pos = i
        rise = address_y - ys[top_pos]
        dropped_back = ys[i] - ys[top_pos]
        if rise > 0.3 * torso and dropped_back > 0.5 * rise:
            break

    # Address: among the frames before the top, the last one where the hands are still near their lowest point.
    address_pos = 0
    if top_pos > 0:
        lowest_before = max(ys[:top_pos])  # max y = lowest hands
        for i in range(top_pos):
            if ys[i] >= lowest_before - 0.1 * torso:
                address_pos = i

    # Impact: after the top, follow the hands down to their lowest point; stop once they clearly rise again.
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
    """How much the knee is bent, in degrees (0 = straight leg), using the better-visible leg."""
    legs = [
        (LM["leftHip"], LM["leftKnee"], LM["leftAnkle"]),
        (LM["rightHip"], LM["rightKnee"], LM["rightAnkle"]),
    ]
    # The most visible leg first. sorted() keeps the original order on a tie, like the TypeScript.
    best = sorted(legs, key=lambda leg: -_vis(f, *leg))[0]
    if _vis(f, *best) < MIN_VISIBILITY:
        return None
    return 180 - angle_at(_px(f, best[0]), _px(f, best[1]), _px(f, best[2]))


# ---------------------------------------------------------------------------------------------------------------------
# The main function
# ---------------------------------------------------------------------------------------------------------------------


def compute_metrics(frames: list[dict], handedness: str) -> dict:
    """Measure one swing. Raises MeasurementError with a message for the user when the clip cannot be measured.

    `handedness` ("right" or "left") does not change anything when filmed from behind, but is kept so the call
    looks the same as in the TypeScript.
    """
    # Step 1: frames in time order, and only the usable ones.
    sorted_frames = sorted(frames, key=lambda f: f["idx"])
    valid = [f for f in sorted_frames if _is_valid(f)]
    if len(valid) < 3:
        raise MeasurementError(NOT_VISIBLE_MESSAGE)

    # Step 2: the key frames.
    key = find_key_frames(valid)
    # The finish only needs the body (the hands are often blurred or behind the head there), so it is the last frame
    # after impact where the torso is visible.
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

    # Step 3: only clips filmed from behind are supported.
    camera_view = detect_camera_view(address)
    if camera_view != "down-the-line":
        raise MeasurementError(DOWN_THE_LINE_ONLY_MESSAGE)
    del handedness  # not needed down the line (see the docstring)

    # Step 4: the measurements.
    tilt_address = _spine_tilt(address)
    tilt_top = _spine_tilt(top)
    torso = _torso_length(address)

    # Head movement from address to the top, measured against the feet when they are visible (so a sway counts),
    # otherwise against the hips.
    fa, ft = _feet_point(address), _feet_point(top)
    if fa is not None and ft is not None:
        ha, ht = _head_point(address), _head_point(top)
        head_shift = _dist((ha[0] - fa[0], ha[1] - fa[1]), (ht[0] - ft[0], ht[1] - ft[1]))
    else:
        head_shift = _dist(_head_rel_hips(address), _head_rel_hips(top))

    knee = _knee_flex(address)

    # Which way is "towards the ball" in this image? The golfer leans towards the ball, so it is the direction the
    # shoulders sit from the hips at address: +1 (to the right in the image) or -1 (to the left).
    ball_dir = js_sign(_shoulder_mid(address)[0] - _hip_mid(address)[0]) or 1
    hip_shift = _shift_from_feet(address, impact, _hip_mid)

    return {
        "cameraView": camera_view,
        # Degrees of forward bend at address.
        "spineTiltAddress": round1(tilt_address),
        "spineTiltTop": round1(tilt_top),
        # How much the forward bend changed from address to the top (smaller is better).
        "spineTiltChange": round1(abs(tilt_top - tilt_address)),
        # Head movement address → top, as % of torso length.
        "headDrift": round1((head_shift / torso) * 100),
        "kneeFlexAddress": None if knee is None else round1(knee),
        # Not measured: from behind, the lead arm is hidden by the body. Kept so older data has the same shape.
        "leadArmAngleTop": None,
        # How much the forward bend changed from address to impact (standing up = "early extension").
        "spineTiltChangeImpact": round1(abs(_spine_tilt(impact) - tilt_address)),
        # Hip movement towards the ball from address to impact, as % of torso length (+ = towards the ball).
        "hipTowardBallImpact": None if hip_shift is None else round1(((hip_shift * ball_dir) / torso) * 100),
        "lowConfidence": [],
        "keyFrames": key,
        "validFrames": len(valid),
    }
