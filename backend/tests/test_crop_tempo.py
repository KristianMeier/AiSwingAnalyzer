"""Cropping to the golfer, the skeleton inside the crop, and swing tempo."""

import io

from PIL import Image

from app.services.crop import crop_box, crop_jpeg, landmarks_in_box
from app.services.tempo import tempo


def golfer(cx: float, cy: float, half_w: float = 0.08, half_h: float = 0.3) -> list[dict]:
    """33 body points spread over a box around (cx, cy), as fractions of the image."""
    return [
        {"x": cx + (-half_w if i % 2 else half_w) * (i % 5) / 4, "y": cy - half_h + (2 * half_h) * i / 32, "z": 0, "visibility": 0.9}
        for i in range(33)
    ]


def test_the_box_is_three_by_four_and_inside_the_image() -> None:
    box = crop_box(golfer(0.5, 0.55, half_h=0.22), 720, 1280)
    assert abs((box["w"] * 720) / (box["h"] * 1280) - 0.75) < 0.01
    assert 0 <= box["x"] and box["x"] + box["w"] <= 1 and 0 <= box["y"] and box["y"] + box["h"] <= 1
    assert box["w"] < 1  # zoomed in, not the whole image


def test_a_golfer_at_the_edge_keeps_the_box_inside_the_image() -> None:
    box = crop_box(golfer(0.95, 0.9), 720, 1280)
    assert box["x"] + box["w"] <= 1.0001 and box["y"] + box["h"] <= 1.0001


def test_nobody_found_gives_the_whole_image() -> None:
    assert crop_box(None, 720, 1280) == {"x": 0.0, "y": 0.0, "w": 1.0, "h": 1.0}


def test_skeleton_points_are_expressed_inside_the_box() -> None:
    lm = golfer(0.5, 0.55)
    box = crop_box(lm, 720, 1280)
    points = landmarks_in_box(lm, box)
    assert len(points) == 33
    assert all(-0.01 <= x <= 1.01 and -0.01 <= y <= 1.01 for x, y, _ in points)  # all inside the cropped picture


def test_the_jpeg_is_cut_to_the_box() -> None:
    image = Image.new("RGB", (720, 1280), "green")
    raw = io.BytesIO()
    image.save(raw, format="JPEG")
    out = Image.open(io.BytesIO(crop_jpeg(raw.getvalue(), {"x": 0.25, "y": 0.25, "w": 0.5, "h": 0.5})))
    assert out.size == (360, 640)


def test_tempo_is_back_time_over_down_time() -> None:
    result = tempo({"address": 200, "top": 1100, "impact": 1400})
    assert result == {"ratio": 3.0, "backswingS": 0.9, "downswingS": 0.3, "proRatio": 3.0}


def test_tempo_is_left_out_when_it_makes_no_sense() -> None:
    assert tempo({"address": None, "top": 1000, "impact": 1300}) is None
    assert tempo({"address": 0, "top": 1000, "impact": 1010}) is None  # a downswing of 0.01 s is not real
    assert tempo({"address": 0, "top": 300, "impact": 1300}) is None  # a downswing slower than the backswing is not believable
