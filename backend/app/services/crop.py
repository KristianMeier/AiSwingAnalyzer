"""Cropping an image to the golfer.

Phone videos are tall with a small golfer in the middle, so shown as they are, the golfer is tiny. From the body
points we know where the golfer is, so we cut a box around them (3 wide : 4 tall, like the tour-pro drawings):

- `crop_box` finds the box, as fractions of the image (0..1). The apps use it to show a zoomed image, and to draw the
  skeleton in the same box.
- `crop_jpeg` cuts the box out of the JPEG. It is sent to Claude, which sees the golfer in far more detail.
"""

import io

from PIL import Image

ASPECT = 3 / 4  # width : height of the box
MIN_VISIBILITY = 0.3  # ignore body points the model is unsure about


def crop_box(landmarks: list[dict] | None, width: int, height: int) -> dict:
    """The box around the golfer: {"x", "y", "w", "h"} as fractions of the image. The whole image when nobody was found."""
    whole = {"x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0}
    if not landmarks:
        return whole
    points = [(p["x"] * width, p["y"] * height) for p in landmarks if p.get("visibility", 0) >= MIN_VISIBILITY]
    if len(points) < 6:
        return whole
    min_x, max_x = min(p[0] for p in points), max(p[0] for p in points)
    min_y, max_y = min(p[1] for p in points), max(p[1] for p in points)
    # Room for the club and the hands, which the body points do not include: a lot to the sides, a little up and down.
    box_w = (max_x - min_x) * 1.9 + 0.04 * width
    box_h = (max_y - min_y) * 1.2 + 0.04 * height
    # Make the box 3:4 by growing the shorter side.
    if box_w / box_h < ASPECT:
        box_w = box_h * ASPECT
    else:
        box_h = box_w / ASPECT
    # Never larger than the image: shrink it, keeping 3:4.
    shrink = min(1.0, width / box_w, height / box_h)
    box_w, box_h = box_w * shrink, box_h * shrink
    # Centre on the golfer, then slide the box back inside the image.
    centre_x, centre_y = (min_x + max_x) / 2, (min_y + max_y) / 2
    left = min(max(centre_x - box_w / 2, 0), width - box_w)
    top = min(max(centre_y - box_h / 2, 0), height - box_h)
    return {"x": left / width, "y": top / height, "w": box_w / width, "h": box_h / height}


def crop_jpeg(jpeg: bytes, box: dict, max_side: int = 1100) -> bytes:
    """The JPEG cut to the box (and made smaller if it is very large)."""
    image = Image.open(io.BytesIO(jpeg)).convert("RGB")
    w, h = image.size
    image = image.crop((round(box["x"] * w), round(box["y"] * h), round((box["x"] + box["w"]) * w), round((box["y"] + box["h"]) * h)))
    if max(image.size) > max_side:
        image.thumbnail((max_side, max_side))
    out = io.BytesIO()
    image.save(out, format="JPEG", quality=88)
    return out.getvalue()


def landmarks_in_box(landmarks: list[dict] | None, box: dict) -> list[list[float]] | None:
    """The body points re-expressed inside the box (0..1 across the box), as [x, y, visibility].
    Drawn on top of the cropped image, they line up with the golfer."""
    if not landmarks:
        return None
    return [
        [round((p["x"] - box["x"]) / box["w"], 4), round((p["y"] - box["y"]) / box["h"], 4), round(p.get("visibility", 0), 2)]
        for p in landmarks
    ]
