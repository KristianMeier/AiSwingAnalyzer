"""Buying credits on the website.

- "mock" (local testing): adds the credits straight away, no payment.
- "stripe": sends the user to Stripe's own payment page. Nothing is added here: credits are added only when Stripe
  confirms the payment, by calling our webhook (handle_stripe_event). What the browser says never counts.
"""

import uuid

import stripe
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import User
from app.services.credits import grant_purchase
from app.swing_core.quota import CREDITS_PER_PURCHASE

MOCK_PURCHASE_MESSAGE = "Test – You now have premium"


class WebhookSignatureError(Exception):
    """The webhook did not come from Stripe (or was changed on the way)."""


def start_purchase(db: Session, user: User) -> dict:
    """{"type": "granted", ...} for mock, {"type": "redirect", "url": <Stripe page>} for Stripe."""
    settings = get_settings()
    if settings.payments_provider == "mock":
        grant_purchase(db, user.id, "mock", None, CREDITS_PER_PURCHASE)
        db.refresh(user)
        return {"type": "granted", "creditsAdded": CREDITS_PER_PURCHASE, "balance": user.credits, "message": MOCK_PURCHASE_MESSAGE}

    if not (settings.stripe_secret_key and settings.stripe_price_id):
        raise RuntimeError("STRIPE_SECRET_KEY and STRIPE_PRICE_ID must be set.")
    app_url = settings.app_url.rstrip("/")
    session = stripe.checkout.Session.create(
        api_key=settings.stripe_secret_key,
        mode="payment",
        line_items=[{"price": settings.stripe_price_id, "quantity": 1}],
        # Ties the payment to the user; the webhook reads it back.
        client_reference_id=str(user.id),
        metadata={"userId": str(user.id)},
        customer_email=user.email,
        success_url=f"{app_url}/account?purchase=success",
        cancel_url=f"{app_url}/account?purchase=cancelled",
    )
    return {"type": "redirect", "url": session.url}


def verify_stripe_event(payload: bytes, signature: str | None) -> dict:
    """Check Stripe's signature on the raw request body. Raises WebhookSignatureError when it does not match."""
    secret = get_settings().stripe_webhook_secret
    if not secret:
        raise RuntimeError("STRIPE_WEBHOOK_SECRET is not set.")
    if not signature:
        raise WebhookSignatureError("Missing Stripe-Signature header.")
    try:
        return stripe.Webhook.construct_event(payload, signature, secret).to_dict()
    except (ValueError, stripe.SignatureVerificationError) as err:
        raise WebhookSignatureError(str(err)) from err


def handle_stripe_event(db: Session, event: dict) -> dict:
    """A paid checkout adds the credits, once: the checkout id is stored as the purchase's unique reference."""
    if event.get("type") != "checkout.session.completed":
        return {"action": "ignored", "reason": f"event {event.get('type')}"}
    session = event["data"]["object"]
    if session.get("payment_status") != "paid":
        return {"action": "ignored", "reason": f"payment_status {session.get('payment_status')}"}
    try:
        user_id = uuid.UUID(session.get("client_reference_id") or (session.get("metadata") or {}).get("userId"))
    except (TypeError, ValueError):
        return {"action": "ignored", "reason": "no user id on the session"}
    # The account may have been deleted since. Answer OK anyway, or Stripe keeps retrying.
    if db.get(User, user_id) is None:
        return {"action": "ignored", "reason": "user not found"}
    if grant_purchase(db, user_id, "stripe", session["id"], CREDITS_PER_PURCHASE):
        return {"action": "granted", "userId": str(user_id), "credits": CREDITS_PER_PURCHASE}
    return {"action": "duplicate", "userId": str(user_id)}
