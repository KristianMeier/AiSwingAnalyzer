"""Calls to Claude (Anthropic's API): one call per analysis, and a streamed answer per chat message.

- The analysis asks for JSON in the shape of AnalysisOutput (structured output), so the answer can be read reliably.
- For Claude Sonnet/Opus 5.x, "fallbacks" are switched on: if Claude's safety check declines a request, the API
  retries it on a suitable other model within the same call, instead of failing.
- Every failure becomes a ClaudeError with a message the user can read.

Tests replace the real calls through `use_claude(...)`.
"""

import base64
import re
from collections.abc import Iterator
from dataclasses import dataclass
from functools import lru_cache
from typing import Protocol

import anthropic

from app.config import get_settings
from app.services.analysis_result import AnalysisOutput, normalise


class ClaudeError(Exception):
    """Claude could not give a usable answer. The message is shown to the user."""


@dataclass
class Image:
    label: str  # e.g. "top, tour pro" or "top, you"
    jpeg: bytes


class Claude(Protocol):
    def analyse(self, model: str, system: str, user_text: str, images: list[Image], effort: str = "medium") -> dict: ...
    def chat(self, model: str, system: str, messages: list[dict]) -> Iterator[str]: ...


def _fallback_options(model: str) -> dict:
    """Server-side fallback works on Claude Sonnet/Opus 5.x (not on Haiku)."""
    if re.match(r"^claude-(sonnet|opus)-5", model):
        return {"betas": ["server-side-fallback-2026-07-01"], "fallbacks": "default"}
    return {}


def _readable(err: Exception) -> ClaudeError:
    """Turn an API error into a message for the user (most specific first)."""
    if isinstance(err, ClaudeError):
        return err
    if isinstance(err, anthropic.AuthenticationError):
        return ClaudeError("The server's Claude API key is invalid.")
    if isinstance(err, anthropic.RateLimitError):
        return ClaudeError("The AI coach is busy right now. Please try again in a minute.")
    if isinstance(err, anthropic.BadRequestError):
        return ClaudeError(f"The AI request was rejected: {err.message}")
    if isinstance(err, anthropic.APIStatusError):
        return ClaudeError(f"The AI service returned an error ({err.status_code}). Please try again.")
    if isinstance(err, anthropic.APIConnectionError):
        return ClaudeError("Could not reach the AI service. Please try again.")
    return ClaudeError("Something went wrong while asking the AI coach. Please try again.")


class AnthropicClaude:
    def __init__(self) -> None:
        key = get_settings().anthropic_api_key
        if not key:
            raise ClaudeError("ANTHROPIC_API_KEY is not set on the server.")
        self.client = anthropic.Anthropic(api_key=key, timeout=120, max_retries=2)

    def analyse(self, model: str, system: str, user_text: str, images: list[Image], effort: str = "medium") -> dict:
        content: list[dict] = []
        for img in images:
            content.append({"type": "text", "text": f"Frame: {img.label}"})
            content.append(
                {
                    "type": "image",
                    "source": {"type": "base64", "media_type": "image/jpeg", "data": base64.b64encode(img.jpeg).decode()},
                }
            )
        content.append({"type": "text", "text": user_text})
        try:
            response = self.client.beta.messages.parse(
                model=model,
                max_tokens=16000,
                system=system,
                messages=[{"role": "user", "content": content}],
                output_format=AnalysisOutput,
                output_config={"effort": effort},  # "high" for a full analysis: a deeper look
                **_fallback_options(model),
            )
        except Exception as err:  # noqa: BLE001 - every failure becomes a readable ClaudeError
            raise _readable(err) from err
        if response.stop_reason == "refusal":
            raise ClaudeError("The AI coach declined to analyse these images. Try a different clip.")
        if response.stop_reason == "max_tokens":
            raise ClaudeError("The AI answer was cut off. Please try again.")
        if response.parsed_output is None:
            raise ClaudeError("The AI answer did not have the expected format. Please try again.")
        return normalise(response.parsed_output)

    def chat(self, model: str, system: str, messages: list[dict]) -> Iterator[str]:
        """Yields the answer piece by piece as Claude writes it."""
        try:
            with self.client.beta.messages.stream(
                model=model,
                max_tokens=4000,
                system=system,
                messages=messages,
                output_config={"effort": "low"},
                **_fallback_options(model),
            ) as stream:
                wrote = False
                for text in stream.text_stream:
                    wrote = True
                    yield text
                if stream.get_final_message().stop_reason == "refusal" and not wrote:
                    yield "Sorry, I can't help with that. Let's keep it about your golf swing."
        except Exception as err:  # noqa: BLE001
            raise _readable(err) from err


_override: Claude | None = None


def use_claude(claude: Claude | None) -> None:
    """Tests: use this instead of the real API (None goes back to the real one)."""
    global _override
    _override = claude


@lru_cache
def _real_claude() -> AnthropicClaude:
    return AnthropicClaude()


def get_claude() -> Claude:
    return _override or _real_claude()
