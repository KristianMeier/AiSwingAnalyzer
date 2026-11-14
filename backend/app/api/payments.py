"""Buying credits: start a purchase on the website, and the two webhooks that add credits after a payment."""

from datetime import timedelta

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.api.deps import DB, CurrentUser
from app.api.errors import api_error
from app.config import get_settings
from app.services import revenuecat
from app.services.log import log_event
from app.services.payments import WebhookSignatureError, handle_stripe_event, start_purchase, verify_stripe_event
from app.services.rate_limit import Rule, allow

router = APIRouter()


@router.post("/api/premium")
def buy_premium(user: CurrentUser, db: DB) -> dict:
    """Website "Buy Premium": mock adds credits directly; Stripe returns the payment page to go to."""
    if not allow(db, f"premium:{user.id}", Rule(limit=10, window=timedelta(hours=1))):
        raise api_error(429, "Too many attempts. Please wait a little.")
    return start_purchase(db, user)


@router.post("/api/stripe/webhook")
async def stripe_webhook(request: Request, db: DB) -> JSONResponse:
    """Stripe calls this after a payment. Credits are added only here, after checking Stripe's signature."""
    if not get_settings().stripe_webhook_secret:
        return JSONResponse({"error": "Webhook not configured."}, status_code=503)
    payload = await request.body()  # the signature covers the exact raw body
    try:
        event = verify_stripe_event(payload, request.headers.get("stripe-signature"))
    except WebhookSignatureError:
        return JSONResponse({"error": "Invalid signature."}, status_code=400)
    outcome = handle_stripe_event(db, event)
    reason = f": {outcome['reason']}" if "reason" in outcome else ""
    level = "warn" if outcome["action"] == "ignored" else "info"
    log_event(db, level, f"stripe.{outcome['action']}", message=f"{event.get('type')} {event.get('id')}{reason}")
    return JSONResponse({"received": True, "outcome": outcome["action"]})


@router.post("/api/revenuecat/webhook")
async def revenuecat_webhook(request: Request, db: DB) -> JSONResponse:
    """RevenueCat calls this after an in-app purchase in the iPhone app."""
    secret = get_settings().revenuecat_webhook_auth
    if not secret:
        return JSONResponse({"error": "Webhook not configured."}, status_code=503)
    if not revenuecat.authorised(request.headers.get("authorization"), secret):
        return JSONResponse({"error": "Unauthorized."}, status_code=401)
    try:
        body = await request.json()
    except ValueError:
        body = None
    outcome = revenuecat.handle_event(db, body)
    if outcome["action"] == "granted":
        message = f"{outcome['credits']} credits" + (" (sandbox)" if outcome.get("sandbox") else "")
    else:
        message = outcome.get("reason")
    level = "warn" if outcome["action"] in ("ignored", "refund") else "info"
    log_event(db, level, f"revenuecat.{outcome['action']}", message=message)
    return JSONResponse({"received": True, "outcome": outcome["action"]})
