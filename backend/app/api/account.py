"""The logged-in user's account: read it, or delete it with everything in it."""

from fastapi import APIRouter

from app.api.auth import UserOut, user_out
from app.api.deps import DB, CurrentUser
from app.services.storage import get_storage

router = APIRouter()


@router.get("/api/account")
def get_account(user: CurrentUser) -> UserOut:
    """Email and credit balance; the apps call this to refresh the credits."""
    return user_out(user)


@router.delete("/api/account")
def delete_account(user: CurrentUser, db: DB) -> dict:
    """GDPR: deletes the user's images and every row about them (analyses, frames, chat and purchases go with it)."""
    images = get_storage().delete_prefix(f"{user.id}/")
    db.delete(user)
    db.commit()
    return {"deleted": True, "images": images}
