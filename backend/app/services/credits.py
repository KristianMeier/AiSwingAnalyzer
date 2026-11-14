"""Credits: spend one, give one back, add bought ones.

Every change is a single SQL statement, so two requests at the same moment can never spend the same credit twice,
and the database's rule `credits >= 0` makes a negative balance impossible.
"""

import uuid

from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.models import Purchase, User


def spend_credit(db: Session, user_id: uuid.UUID) -> bool:
    """Take one credit. False (and nothing changes) when the user has none."""
    row = db.execute(
        update(User).where(User.id == user_id, User.credits >= 1).values(credits=User.credits - 1).returning(User.id)
    ).first()
    db.commit()
    return row is not None


def refund_credit(db: Session, user_id: uuid.UUID, amount: int = 1) -> None:
    """Give credits back, e.g. for an analysis that could not be finished."""
    db.execute(update(User).where(User.id == user_id).values(credits=User.credits + amount))
    db.commit()


def grant_purchase(db: Session, user_id: uuid.UUID, provider: str, provider_ref: str | None, credits: int) -> bool:
    """Record a purchase and add its credits. False when this payment (provider_ref) was already counted:
    payment providers sometimes send the same notification twice, and it must not add credits twice."""
    try:
        db.add(Purchase(user_id=user_id, provider=provider, provider_ref=provider_ref, credits_granted=credits))
        db.execute(update(User).where(User.id == user_id).values(credits=User.credits + credits))
        db.commit()
        return True
    except IntegrityError as err:
        db.rollback()
        if "purchases_provider_ref_unique" in str(err.orig):
            return False
        raise
