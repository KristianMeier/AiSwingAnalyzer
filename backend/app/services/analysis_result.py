"""The shape of Claude's analysis, and how it is cleaned up before it is saved.

`AnalysisOutput` is what Claude is asked to return (as JSON). Claude follows the shape, but not always the length
hints, so `normalise` trims long texts, keeps severity between 1 and 3 and removes anything that looks like a link.
The result is a plain dict, stored in analyses.result and shown by the apps.
"""

import re
from typing import Literal
from urllib.parse import quote_plus

from pydantic import BaseModel, Field

KeyFrameName = Literal["address", "top", "impact", "finish"]
KEY_FRAME_NAMES: tuple[KeyFrameName, ...] = ("address", "top", "impact", "finish")

# Longest allowed text per field (characters) and most issues kept.
LIMITS = {"summary": 1500, "title": 120, "why": 800, "drill_name": 120, "query": 120, "issues": 6, "comment": 600}


class Drill(BaseModel):
    name: str = Field(description="Short drill name, at most 8 words.")
    youtube_query: str = Field(description="A YouTube search query for the drill, at most 8 words. Never a URL.")


class Issue(BaseModel):
    title: str = Field(description="Short issue title, at most 8 words.")
    severity: int = Field(description="1 = minor polish, 2 = moderate, 3 = biggest impact.")
    why: str = Field(description="Why it matters and what the measurements show, 1-3 sentences.")
    drill: Drill


class FrameComment(BaseModel):
    frame: KeyFrameName
    comment: str = Field(
        description="The most important differences from the tour pro in this position and what to copy "
        "(or, without a pro, what is good or to fix). 2-3 sentences."
    )


class AnalysisOutput(BaseModel):
    """What Claude returns."""

    summary: str = Field(description="Plain-English summary of the swing, at most 6 sentences.")
    issues: list[Issue] = Field(description="The most important issues, ordered by importance.")
    frame_comments: list[FrameComment] = Field(description="One comment per position you received.")


def _clip(text: str, limit: int) -> str:
    """Shorten a text to `limit` characters, cutting at a space and adding "…"."""
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    cut = text[: limit - 1]
    space = cut.rfind(" ")
    return (cut[:space] if space > limit * 0.6 else cut) + "…"


def normalise(raw: AnalysisOutput) -> dict:
    """Claude's answer, cleaned up and ready to save."""
    issues = sorted(raw.issues, key=lambda i: -i.severity)[: LIMITS["issues"]]  # most severe first (stable)
    comments = []
    for name in KEY_FRAME_NAMES:  # one comment per position, in swing order
        found = next((c for c in raw.frame_comments if c.frame == name and c.comment.strip()), None)
        if found:
            comments.append({"frame": name, "comment": _clip(found.comment, LIMITS["comment"])})
    return {
        "summary": raw.summary.strip()[: LIMITS["summary"]],
        "issues": [
            {
                "title": _clip(i.title, LIMITS["title"]),
                "severity": min(3, max(1, round(i.severity))),
                "why": _clip(i.why, LIMITS["why"]),
                "drill": {
                    "name": _clip(i.drill.name, LIMITS["drill_name"]),
                    # A search query, never a link: Claude must not be able to put links in front of users.
                    "youtube_query": _clip(re.sub(r"https?://\S+", "", i.drill.youtube_query), LIMITS["query"])
                    or _clip(i.drill.name, LIMITS["query"]),
                },
            }
            for i in issues
        ],
        "frame_comments": comments,
    }


def youtube_search_url(query: str) -> str:
    """The app builds YouTube links itself, from a search query, so no link ever comes from Claude."""
    cleaned = " ".join(query.split())[:120]
    return f"https://www.youtube.com/results?search_query={quote_plus(cleaned)}"
