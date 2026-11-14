"""Accounts: create one, check a login, look one up, delete one."""

import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.models import User
from app.services.passwords import check_password, hash_password
from app.swing_core.quota import STARTING_CREDITS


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
