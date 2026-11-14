"""Credits bought in the iPhone app (Apple in-app purchase), reported by RevenueCat's webhook.

The app logs in to RevenueCat with our own user id, so `app_user_id` in the webhook is the account to credit.
Apple's transaction id is stored as the purchase's unique reference, so the same purchase never counts twice.
Setup: docs/RevenueCatAppleSetup.md (in the original project).
"""

import hmac
import uuid

from sqlalchemy.orm import Session

from app.db.models import User
from app.services.credits import grant_purchase
from app.swing_core.quota import APPLE_CREDIT_PRODUCTS


def authorised(header: str | None, secret: str) -> bool:
    """RevenueCat sends the Authorization value set on the webhook; accept it with or without "Bearer ".
    Compared in constant time, so the secret cannot be guessed one character at a time."""
    if not header:
        return False
    value = header.removeprefix("Bearer ")
    return hmac.compare_digest(value.encode(), secret.encode())


def handle_event(db: Session, body: dict | None) -> dict:
    event = (body or {}).get("event")
    if not isinstance(event, dict) or "type" not in event:
        return {"action": "ignored", "reason": "not a RevenueCat event"}
    kind = event["type"]
    product = event.get("product_id")
    try:
        user_id = uuid.UUID(event.get("app_user_id") or "")
    except ValueError:
        user_id = None

    if kind == "CANCELLATION" and product in APPLE_CREDIT_PRODUCTS:
        # Apple refunded a purchase. The credits may already be spent, so this is only logged.
        return {"action": "refund", "userId": str(user_id) if user_id else None, "reason": f"{product} {event.get('transaction_id') or ''}"}
    if kind != "NON_RENEWING_PURCHASE":
        return {"action": "ignored", "reason": f"event {kind}"}
    credits = APPLE_CREDIT_PRODUCTS.get(product or "")
    if not credits:
        return {"action": "ignored", "reason": f"unknown product {product}"}
    if not event.get("transaction_id"):
        return {"action": "ignored", "reason": "no transaction id"}
    if user_id is None:
        return {"action": "ignored", "reason": f"app_user_id is not one of our users ({event.get('app_user_id')})"}
    if db.get(User, user_id) is None:
        return {"action": "ignored", "reason": "user not found"}
    if grant_purchase(db, user_id, "apple", f"apple:{event['transaction_id']}", credits):
        return {"action": "granted", "userId": str(user_id), "credits": credits, "sandbox": event.get("environment") == "SANDBOX"}
    return {"action": "duplicate", "userId": str(user_id)}
