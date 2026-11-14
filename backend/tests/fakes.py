"""Stand-ins for Supabase Storage and Claude in tests: they behave the same way but live in memory and cost nothing."""

from collections.abc import Iterator

from app.services.claude import ClaudeError, Image

JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 200  # starts like a real JPEG file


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

    def analyse(self, model: str, system: str, user_text: str, images: list[Image]) -> dict:
        self.calls.append({"model": model, "images": [i.label for i in images], "user_text": user_text})
        if self.fail_with:
            raise ClaudeError(self.fail_with)
        return {
            "summary": "Solid posture overall.",
            "issues": [
                {"title": "Hips move towards the ball", "severity": 3, "why": "Early extension.",
                 "drill": {"name": "Chair drill", "youtube_query": "golf chair drill early extension"}},
                {"title": "Short backswing", "severity": 1, "why": "Hands stop low.",
                 "drill": {"name": "Turn drill", "youtube_query": "golf shoulder turn drill"}},
            ],
            "frame_comments": [{"frame": "top", "comment": "Your spine angle matches the pro."}],
        }

    def chat(self, model: str, system: str, messages: list[dict]) -> Iterator[str]:
        self.calls.append({"model": model, "messages": messages})
        if self.fail_with:
            raise ClaudeError(self.fail_with)
        yield "Keep your "
        yield "spine angle."
