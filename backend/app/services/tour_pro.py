"""The tour-pro reference every swing is compared with: four drawings (address, top, impact, finish) and their
measurements, in app/tour_pro/. Built from assets/ by the original project's script (see assets/).

The web app serves the same images at /tour-pro/<name>.jpg for the result page; the backend reads them here to send
them to Claude next to the golfer's images.
"""

import json
from functools import lru_cache
from pathlib import Path

FOLDER = Path(__file__).parent.parent / "tour_pro"
POSITIONS = ("address", "top", "impact", "finish")


@lru_cache
def reference() -> dict | None:
    """The reference (name, measurements, one entry per position), or None if it is not installed."""
    file = FOLDER / "reference.json"
    return json.loads(file.read_text(encoding="utf-8")) if file.exists() else None


def frame_jpeg(position: str) -> bytes:
    ref = reference()
    if ref is None:
        raise RuntimeError("No tour-pro reference installed.")
    return (FOLDER / ref["frames"][position]["file"]).read_bytes()


def frame_url(position: str) -> str | None:
    """The image's address on the web app, e.g. "/tour-pro/top.jpg"."""
    ref = reference()
    return f"/tour-pro/{ref['frames'][position]['file']}" if ref else None
