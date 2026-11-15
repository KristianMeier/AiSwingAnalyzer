"""The database tables, described as Python classes (SQLAlchemy "models").

One class = one table. Each attribute is a column. The tables are created and changed by migrations in
`backend/migrations/` — this file only describes them so the Python code can read and write rows.

Table and column names are the same as in the original SwingAnalyzer, so its data can be copied over unchanged.

    users ─┬─< analyses ─┬─< frames          (one user has many analyses; one analysis has up to 30 frames)
           │             └─< chat_messages
           └─< purchases
    rate_limit_hits, app_events               (stand-alone: rate limiting and the diagnostic log)
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """The parent of every table class."""


def _id() -> Mapped[uuid.UUID]:
    """A random unique id, made by the database."""
    return mapped_column(UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()"))


def _created_at() -> Mapped[datetime]:
    """When the row was created, filled in by the database."""
    return mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class User(Base):
    """An account. The password is never stored, only a bcrypt hash of it."""

    __tablename__ = "users"

    id: Mapped[uuid.UUID] = _id()
    email: Mapped[str] = mapped_column(Text, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    credits: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    # A guest is someone trying the app without an account: a real row with a made-up email, one credit, and no
    # password they know. "Create account" turns the guest into a normal account and keeps their analyses.
    is_guest: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))
    created_at: Mapped[datetime] = _created_at()

    __table_args__ = (
        Index("users_email_unique", "email", unique=True),
        # The database itself refuses a negative balance, whatever the code does.
        CheckConstraint("credits >= 0", name="users_credits_non_negative"),
    )


class Analysis(Base):
    """One analysed swing: its status, the measurements and Claude's result."""

    __tablename__ = "analyses"

    id: Mapped[uuid.UUID] = _id()
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(Text, nullable=False)  # "free" or "paid"
    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="uploading")
    handedness: Mapped[str] = mapped_column(Text, nullable=False, server_default="right")
    frame_count: Mapped[int] = mapped_column(Integer, nullable=False)
    score: Mapped[float | None] = mapped_column(Float)
    metrics: Mapped[dict | None] = mapped_column(JSONB)  # the measurements (swing_core output)
    top_frame_index: Mapped[int | None] = mapped_column(Integer)
    result: Mapped[dict | None] = mapped_column(JSONB)  # Claude's summary, issues and comments
    model: Mapped[str | None] = mapped_column(Text)  # which Claude model wrote the result
    error: Mapped[str | None] = mapped_column(Text)
    clip_name: Mapped[str | None] = mapped_column(Text)  # the video's file name (not the video)
    report_key: Mapped[str | None] = mapped_column(Text)  # where the internal PDF report is stored
    created_at: Mapped[datetime] = _created_at()

    __table_args__ = (
        CheckConstraint("kind in ('free', 'paid')", name="analyses_kind_valid"),
        CheckConstraint("status in ('uploading', 'processing', 'complete', 'failed')", name="analyses_status_valid"),
        CheckConstraint("handedness in ('right', 'left')", name="analyses_handedness_valid"),
        # One free analysis per user. The database enforces it, so two requests at the same time cannot both get one.
        Index("analyses_one_free_per_user", "user_id", unique=True, postgresql_where=text("kind = 'free'")),
        Index("analyses_user_created_idx", "user_id", "created_at"),
    )


class Frame(Base):
    """One still image of an analysis. The image file itself is in Supabase Storage at `storage_key`."""

    __tablename__ = "frames"

    id: Mapped[uuid.UUID] = _id()
    analysis_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("analyses.id", ondelete="CASCADE"), nullable=False
    )
    idx: Mapped[int] = mapped_column(Integer, nullable=False)  # 0, 1, 2 … in time order
    storage_key: Mapped[str] = mapped_column(Text, nullable=False)  # e.g. "<user>/<analysis>/07.jpg"
    width: Mapped[int] = mapped_column(Integer, nullable=False)
    height: Mapped[int] = mapped_column(Integer, nullable=False)
    time_ms: Mapped[int | None] = mapped_column(Integer)  # where in the clip the image was taken
    landmarks: Mapped[list | None] = mapped_column(JSONB)  # the 33 body points (None = nobody found)

    __table_args__ = (Index("frames_analysis_idx_unique", "analysis_id", "idx", unique=True),)


class Purchase(Base):
    """Credits bought (Stripe on the website, Apple in the app) or granted in a test build."""

    __tablename__ = "purchases"

    id: Mapped[uuid.UUID] = _id()
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    provider: Mapped[str] = mapped_column(Text, nullable=False)  # "mock", "stripe" or "apple"
    # The payment provider's id for the purchase. Unique, so the same payment can never add credits twice.
    provider_ref: Mapped[str | None] = mapped_column(Text)
    credits_granted: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = _created_at()

    __table_args__ = (
        CheckConstraint("provider in ('mock', 'stripe', 'apple')", name="purchases_provider_valid"),
        Index(
            "purchases_provider_ref_unique",
            "provider_ref",
            unique=True,
            postgresql_where=text("provider_ref is not null"),
        ),
    )


class ChatMessage(Base):
    """One message in the chat with the AI coach about an analysis."""

    __tablename__ = "chat_messages"

    id: Mapped[uuid.UUID] = _id()
    analysis_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("analyses.id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[str] = mapped_column(Text, nullable=False)  # "user" or "assistant"
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = _created_at()

    __table_args__ = (
        CheckConstraint("role in ('user', 'assistant')", name="chat_messages_role_valid"),
        Index("chat_messages_analysis_idx", "analysis_id", "created_at"),
    )


class RateLimitHit(Base):
    """One request counted for rate limiting. In the database (not in memory), because Vercel runs many copies of
    the backend at once and they must share the count."""

    __tablename__ = "rate_limit_hits"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(Text, nullable=False)  # e.g. "upload:<user id>"
    created_at: Mapped[datetime] = _created_at()

    __table_args__ = (Index("rate_limit_hits_key_created_idx", "key", "created_at"),)


class AppEvent(Base):
    """The diagnostic log: failures and timings from the backend and the apps. No images, video or secrets."""

    __tablename__ = "app_events"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    created_at: Mapped[datetime] = _created_at()
    level: Mapped[str] = mapped_column(Text, nullable=False)  # "info", "warn" or "error"
    source: Mapped[str] = mapped_column(Text, nullable=False)  # "server" or "client"
    event: Mapped[str] = mapped_column(Text, nullable=False)  # e.g. "analysis.completed"
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    analysis_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True))
    message: Mapped[str | None] = mapped_column(Text)
    detail: Mapped[dict | None] = mapped_column(JSONB)

    __table_args__ = (
        CheckConstraint("level in ('info', 'warn', 'error')", name="app_events_level_valid"),
        CheckConstraint("source in ('server', 'client')", name="app_events_source_valid"),
        Index("app_events_created_idx", "created_at"),
    )
