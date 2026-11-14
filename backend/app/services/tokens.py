"""Login tokens.

After login the app gets a token: a signed piece of text that says "this is user X, until date Y". The app sends it
with every call (`Authorization: Bearer <token>`). Only the backend knows JWT_SECRET, so nobody else can make one.
The same kind of token is used by the web app and the iPhone app.
"""

import uuid
from datetime import UTC, datetime, timedelta

import jwt

from app.config import get_settings

TOKEN_DAYS = 30
_ISSUER = "ai-swing-analyzer"
_AUDIENCE = "ai-swing-analyzer-app"


def _secret() -> str:
    secret = get_settings().jwt_secret
    if not secret or len(secret) < 32:
        raise RuntimeError("JWT_SECRET must be set (at least 32 characters).")
    return secret


def create_token(user_id: uuid.UUID, now: datetime | None = None) -> str:
    issued = now or datetime.now(UTC)
    claims = {
        "sub": str(user_id),
        "iss": _ISSUER,
        "aud": _AUDIENCE,
        "iat": issued,
        "exp": issued + timedelta(days=TOKEN_DAYS),
    }
    return jwt.encode(claims, _secret(), algorithm="HS256")


def read_token(token: str) -> uuid.UUID | None:
    """The user id in a valid token, or None if the token is missing, forged, expired or for something else."""
    try:
        claims = jwt.decode(token, _secret(), algorithms=["HS256"], audience=_AUDIENCE, issuer=_ISSUER)
        return uuid.UUID(claims["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
