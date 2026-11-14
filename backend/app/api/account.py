"""The logged-in user's account. (Deleting an account is added together with image storage.)"""

from fastapi import APIRouter

from app.api.auth import UserOut, user_out
from app.api.deps import CurrentUser

router = APIRouter()


@router.get("/api/account")
def get_account(user: CurrentUser) -> UserOut:
    """Email and credit balance; the apps call this to refresh the credits."""
    return user_out(user)
