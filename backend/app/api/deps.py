"""Things routes ask FastAPI for with Depends(...): the logged-in user, the caller's IP address."""

from typing import Annotated

from fastapi import Depends, Header, Request
from sqlalchemy.orm import Session

from app.api.errors import api_error
from app.db.models import User
from app.db.session import get_db
from app.services.tokens import read_token
from app.services.users import get_user

DB = Annotated[Session, Depends(get_db)]


def current_user(db: DB, authorization: Annotated[str | None, Header()] = None) -> User:
    """The user behind `Authorization: Bearer <token>`, or a 401 error."""
    token = authorization.removeprefix("Bearer ").strip() if authorization else ""
    user_id = read_token(token) if token else None
    user = get_user(db, user_id) if user_id else None
    if user is None:
        raise api_error(401, "Please log in.")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def client_ip(request: Request) -> str:
    """The caller's IP address. On Vercel the real one is the first in X-Forwarded-For."""
    forwarded = request.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or (request.client.host if request.client else "unknown")
