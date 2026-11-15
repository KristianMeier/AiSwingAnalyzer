"""The shape of Claude's analysis, and how it is cleaned up before it is saved.

The analysis is written for a **beginner**: plain words, no angles or percentages, one clear thing to fix first, and
simple steps to try. `AnalysisOutput` is what Claude is asked to return (as JSON). Claude follows the shape, but not
always the length hints, so `normalise` trims long texts, keeps severity between 1 and 3 and removes anything that
looks like a link. The result is a plain dict, stored in analyses.result and shown by the apps.

Older analyses (made before this format) only have `summary` and `issues`; the view code copes with both.
"""

import re
from typing import Literal
from urllib.parse import quote_plus

from pydantic import BaseModel, Field

KeyFrameName = Literal["address", "top", "impact", "finish"]
KEY_FRAME_NAMES: tuple[KeyFrameName, ...] = ("address", "top", "impact", "finish")

# Longest allowed text per field (characters) and most items kept.
LIMITS = {
    "headline": 90, "summary": 1200, "title": 100, "text": 600, "step": 240, "feel": 240, "drill": 100,
    "comment": 600, "strengths": 3, "tips": 3, "steps": 3, "plan": 4,
}


class Drill(BaseModel):
    name: str = Field(description="Short drill name, at most 6 words.")
    youtube_query: str = Field(description="A YouTube search query for the drill, at most 8 words. Never a URL.")


class Strength(BaseModel):
    title: str = Field(description="What the golfer does well, at most 6 words.")
    detail: str = Field(description="One or two sentences on what you can see and why it helps.")


class PriorityFix(BaseModel):
    title: str = Field(description="The one thing to fix first, at most 8 words, plain words.")
    what_is_happening: str = Field(description="What you can see in the swing, in 1-2 plain sentences.")
    why_it_matters: str = Field(description="What it does to the shot, in 1-2 plain sentences.")
    steps: list[str] = Field(description="2-3 short, concrete things to do, as instructions.")
    how_it_should_feel: str = Field(description="One sentence describing how the fix should feel in the body.")
    drill: Drill


class Tip(BaseModel):
    title: str = Field(description="Short title, at most 8 words.")
    severity: int = Field(description="1 = small polish, 2 = worth working on, 3 = important.")
    why: str = Field(description="What you see and why it matters, 1-2 plain sentences.")
    how_to_fix: str = Field(description="What to do, 1-2 plain sentences.")
    drill: Drill


class FrameComment(BaseModel):
    frame: KeyFrameName
    comment: str = Field(description="The main difference from the tour pro in this position and what to copy. 2-3 plain sentences.")


class PracticeStep(BaseModel):
    title: str = Field(description="Short title, e.g. 'Slow-motion swings'.")
    instruction: str = Field(description="What to do and how many times, in one or two sentences.")


class AnalysisOutput(BaseModel):
    """What Claude returns."""

    headline: str = Field(description="One friendly sentence about this swing, at most 12 words.")
    summary: str = Field(description="3-5 plain sentences: what is good, what to work on, and what to expect.")
    strengths: list[Strength] = Field(description="2-3 things the golfer does well.")
    priority_fix: PriorityFix
    tips: list[Tip] = Field(description="1-3 further things to work on, after the priority fix.")
    frame_comments: list[FrameComment] = Field(description="One comment per position you were given a tour pro image for.")
    practice_plan: list[PracticeStep] = Field(description="3 steps for the next session at the range, easiest first.")


def _clip(text: str, limit: int) -> str:
    """Shorten a text to `limit` characters, cutting at a space and adding "…"."""
    text = " ".join(text.split())
    if len(text) <= limit:
        return text
    cut = text[: limit - 1]
    space = cut.rfind(" ")
    return (cut[:space] if space > limit * 0.6 else cut) + "…"


def _drill(d: Drill) -> dict:
    return {
        "name": _clip(d.name, LIMITS["drill"]),
        # A search query, never a link: Claude must not be able to put links in front of users.
        "youtube_query": _clip(re.sub(r"https?://\S+", "", d.youtube_query), LIMITS["drill"]) or _clip(d.name, LIMITS["drill"]),
    }


def normalise(raw: AnalysisOutput) -> dict:
    """Claude's answer, cleaned up and ready to save."""
    fix = raw.priority_fix
    comments = []
    for name in KEY_FRAME_NAMES:  # one comment per position, in swing order
        found = next((c for c in raw.frame_comments if c.frame == name and c.comment.strip()), None)
        if found:
            comments.append({"frame": name, "comment": _clip(found.comment, LIMITS["comment"])})
    return {
        "headline": _clip(raw.headline, LIMITS["headline"]),
        "summary": raw.summary.strip()[: LIMITS["summary"]],
        "strengths": [
            {"title": _clip(s.title, LIMITS["title"]), "detail": _clip(s.detail, LIMITS["text"])}
            for s in raw.strengths[: LIMITS["strengths"]]
        ],
        "priority_fix": {
            "title": _clip(fix.title, LIMITS["title"]),
            "what_is_happening": _clip(fix.what_is_happening, LIMITS["text"]),
            "why_it_matters": _clip(fix.why_it_matters, LIMITS["text"]),
            "steps": [_clip(s, LIMITS["step"]) for s in fix.steps[: LIMITS["steps"]]],
            "how_it_should_feel": _clip(fix.how_it_should_feel, LIMITS["feel"]),
            "drill": _drill(fix.drill),
        },
        "tips": [
            {
                "title": _clip(t.title, LIMITS["title"]),
                "severity": min(3, max(1, round(t.severity))),
                "why": _clip(t.why, LIMITS["text"]),
                "how_to_fix": _clip(t.how_to_fix, LIMITS["text"]),
                "drill": _drill(t.drill),
            }
            for t in sorted(raw.tips, key=lambda t: -t.severity)[: LIMITS["tips"]]
        ],
        "frame_comments": comments,
        "practice_plan": [
            {"title": _clip(p.title, LIMITS["title"]), "instruction": _clip(p.instruction, LIMITS["text"])}
            for p in raw.practice_plan[: LIMITS["plan"]]
        ],
    }


def youtube_search_url(query: str) -> str:
    """The app builds YouTube links itself, from a search query, so no link ever comes from Claude."""
    cleaned = " ".join(query.split())[:120]
    return f"https://www.youtube.com/results?search_query={quote_plus(cleaned)}"
