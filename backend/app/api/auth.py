"""Sign up and log in. Both return a login token and the account.

The iPhone app of the original SwingAnalyzer calls /api/mobile/register and /api/mobile/login; the same handlers
answer there too, so the app can switch to this backend without changes.
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr, Field

from app.api.deps import DB, CurrentUser, client_ip
from app.api.errors import api_error
from app.db.models import User
from app.services.rate_limit import RULES, allow
from app.services.tokens import TOKEN_DAYS, create_token
from app.services.storage import get_storage
from app.services.users import (
    EmailTakenError,
    create_guest,
    delete_users,
    login_user,
    old_guest_ids,
    register_user,
    upgrade_guest,
)

router = APIRouter()


class Credentials(BaseModel):
    email: EmailStr = Field(max_length=254)
    password: str = Field(min_length=8, max_length=200)


class UserOut(BaseModel):
    id: str
    email: str
    credits: int
    isGuest: bool = False


class LoginResponse(BaseModel):
    token: str
    expiresInDays: int
    user: UserOut


def user_out(user: User) -> UserOut:
    return UserOut(id=str(user.id), email=user.email, credits=user.credits, isGuest=user.is_guest)


def _logged_in(user: User) -> LoginResponse:
    return LoginResponse(token=create_token(user.id), expiresInDays=TOKEN_DAYS, user=user_out(user))


@router.post("/api/auth/register", status_code=201)
@router.post("/api/mobile/register", status_code=201, include_in_schema=False)
def register(body: Credentials, db: DB, ip: str = Depends(client_ip)) -> LoginResponse:
    if not allow(db, f"register:{ip}", RULES["auth"]):
        raise api_error(429, "Too many attempts. Please wait a few minutes and try again.")
    try:
        user = register_user(db, body.email, body.password)
    except EmailTakenError:
        raise api_error(409, "An account with this email already exists.") from None
    return _logged_in(user)


@router.post("/api/auth/login")
@router.post("/api/mobile/login", include_in_schema=False)
def login(body: Credentials, db: DB, ip: str = Depends(client_ip)) -> LoginResponse:
    if not allow(db, f"login:{ip}", RULES["auth"]):
        raise api_error(429, "Too many attempts. Please wait a few minutes and try again.")
    user = login_user(db, body.email, body.password)
    if user is None:
        raise api_error(401, "Wrong email or password.")
    return _logged_in(user)


@router.post("/api/auth/guest", status_code=201)
@router.post("/api/mobile/guest", status_code=201, include_in_schema=False)
def guest(db: DB, ip: str = Depends(client_ip)) -> LoginResponse:
    """Try the app without an account. Limited per IP address; old guests are cleaned up here, so no extra job is needed."""
    if not allow(db, f"guest:{ip}", RULES["guest"]):
        raise api_error(429, "Too many guest sessions from this network today. Please create an account instead.")
    stale = old_guest_ids(db)
    for user_id in stale:
        get_storage().delete_prefix(f"{user_id}/")
    delete_users(db, stale)
    return _logged_in(create_guest(db))


class Upgrade(Credentials):
    """Same fields as sign-up: the email and password the guest chooses."""


@router.post("/api/auth/upgrade")
@router.post("/api/mobile/upgrade", status_code=200, include_in_schema=False)
def upgrade(body: Upgrade, user: CurrentUser, db: DB) -> LoginResponse:
    """A guest creates an account and keeps their analyses."""
    if not user.is_guest:
        raise api_error(409, "You already have an account.")
    try:
        upgraded = upgrade_guest(db, user, body.email, body.password)
    except EmailTakenError:
        raise api_error(409, "An account with this email already exists.") from None
    return _logged_in(upgraded)
