"""Accounts: create one, check a login, look one up, delete one."""

import secrets
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.models import User
from app.services.passwords import check_password, hash_password
from app.swing_core.quota import GUEST_CREDITS, STARTING_CREDITS

GUEST_EMAIL_DOMAIN = "guest.invalid"  # not a real domain, so a guest email can never receive mail or clash with a real one
GUEST_KEEP_DAYS = 14  # a guest who never creates an account is deleted after this long


class EmailTakenError(Exception):
    """Someone already has an account with this email."""


def normalise_email(email: str) -> str:
    """Emails are compared without case and surrounding spaces: " Kim@Mail.dk " is the same as "kim@mail.dk"."""
    return email.strip().lower()


def register_user(db: Session, email: str, password: str) -> User:
    """Create an account with STARTING_CREDITS credits. Raises EmailTakenError if the email is in use."""
    user = User(email=normalise_email(email), password_hash=hash_password(password), credits=STARTING_CREDITS)
    db.add(user)
    try:
        db.commit()
    except IntegrityError as err:
        db.rollback()
        # The database's unique index on email decides, so two sign-ups at the same moment cannot both succeed.
        if "users_email_unique" in str(err.orig):
            raise EmailTakenError from err
        raise
    db.refresh(user)
    return user


def login_user(db: Session, email: str, password: str) -> User | None:
    """The user when email and password match, otherwise None (we never say which of the two was wrong)."""
    user = db.scalar(select(User).where(User.email == normalise_email(email)))
    if not check_password(password, user.password_hash if user else None):
        return None
    return user


def get_user(db: Session, user_id: uuid.UUID) -> User | None:
    return db.get(User, user_id)


def create_guest(db: Session) -> User:
    """Someone trying the app without an account: a real user row with a made-up email, a password nobody knows and
    GUEST_CREDITS credits (one full analysis). Their analyses are kept if they create an account later."""
    guest = User(
        email=f"guest-{uuid.uuid4()}@{GUEST_EMAIL_DOMAIN}",
        password_hash=hash_password(secrets.token_urlsafe(32)),
        credits=GUEST_CREDITS,
        is_guest=True,
    )
    db.add(guest)
    db.commit()
    db.refresh(guest)
    return guest


def upgrade_guest(db: Session, guest: User, email: str, password: str) -> User:
    """Turn a guest into a normal account with the same id, so their analyses stay. The credits become the normal
    starting amount (the guest credit already used is not given twice). Raises EmailTakenError if the email is in use."""
    try:
        db.execute(
            update(User)
            .where(User.id == guest.id, User.is_guest.is_(True))
            .values(
                email=normalise_email(email),
                password_hash=hash_password(password),
                is_guest=False,
                credits=User.credits + (STARTING_CREDITS - GUEST_CREDITS),
            )
        )
        db.commit()
    except IntegrityError as err:
        db.rollback()
        if "users_email_unique" in str(err.orig):
            raise EmailTakenError from err
        raise
    db.refresh(guest)
    return guest


def old_guest_ids(db: Session, now: datetime | None = None) -> list[uuid.UUID]:
    """Guests older than GUEST_KEEP_DAYS (at most 50 at a time). The caller deletes their images, then `delete_users`."""
    cutoff = (now or datetime.now(UTC)) - timedelta(days=GUEST_KEEP_DAYS)
    return list(db.scalars(select(User.id).where(User.is_guest.is_(True), User.created_at < cutoff).limit(50)))


def delete_users(db: Session, ids: list[uuid.UUID]) -> None:
    if ids:
        db.execute(delete(User).where(User.id.in_(ids)))  # analyses, images rows, chat and purchases go with them
        db.commit()
