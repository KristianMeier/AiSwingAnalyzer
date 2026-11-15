"""Stand-ins for Supabase Storage and Claude in tests: they behave the same way but live in memory and cost nothing."""

import io
from collections.abc import Iterator

from PIL import Image as PILImage

from app.services.claude import ClaudeError, Image

def _real_jpeg() -> bytes:
    """A small but real JPEG (the analysis cuts the images, so they must be decodable)."""
    out = io.BytesIO()
    PILImage.new("RGB", (72, 128), "green").save(out, format="JPEG")
    return out.getvalue()


JPEG = _real_jpeg()


class FakeStorage:
    def __init__(self) -> None:
        self.files: dict[str, bytes] = {}

    def signed_upload_url(self, key: str) -> str:
        return f"https://storage.test/upload/{key}"

    def signed_view_url(self, key: str) -> str:
        return f"https://storage.test/view/{key}"

    def size(self, key: str) -> int | None:
        return len(self.files[key]) if key in self.files else None

    def read(self, key: str, first_bytes: int | None = None) -> bytes:
        data = self.files[key]
        return data[:first_bytes] if first_bytes else data

    def count(self, prefix: str) -> int:
        return sum(1 for k in self.files if k.startswith(prefix))

    def delete_prefix(self, prefix: str) -> int:
        keys = [k for k in self.files if k.startswith(prefix)]
        for k in keys:
            del self.files[k]
        return len(keys)


class FakeClaude:
    """Answers like Claude would, and remembers what it was asked."""

    def __init__(self) -> None:
        self.calls: list[dict] = []
        self.fail_with: str | None = None

    def analyse(self, model: str, system: str, user_text: str, images: list[Image], effort: str = "medium") -> dict:
        self.calls.append({"model": model, "images": [i.label for i in images], "user_text": user_text, "effort": effort, "system": system})
        if self.fail_with:
            raise ClaudeError(self.fail_with)
        drill = {"name": "Chair drill", "youtube_query": "golf chair drill early extension"}
        return {
            "headline": "A solid base with room to grow",
            "summary": "Solid posture overall.",
            "strengths": [{"title": "Steady head", "detail": "Your head stays still."}],
            "priority_fix": {
                "title": "Stay down through the shot",
                "what_is_happening": "Your hips move towards the ball.",
                "why_it_matters": "It makes contact less reliable.",
                "steps": ["Feel your seat touch a chair behind you.", "Keep your chest over the ball."],
                "how_it_should_feel": "Like sitting back on a bar stool.",
                "drill": drill,
            },
            "tips": [
                {"title": "Fuller turn", "severity": 1, "why": "Hands stop low.", "how_to_fix": "Turn your back to the target.",
                 "drill": {"name": "Turn drill", "youtube_query": "golf shoulder turn drill"}}
            ],
            "frame_comments": [{"frame": "top", "comment": "Your spine angle matches the pro."}],
            "practice_plan": [{"title": "Slow swings", "instruction": "Ten slow swings feeling the chair."}],
        }

    def chat(self, model: str, system: str, messages: list[dict]) -> Iterator[str]:
        self.calls.append({"model": model, "messages": messages})
        if self.fail_with:
            raise ClaudeError(self.fail_with)
        yield "Keep your "
        yield "spine angle."
