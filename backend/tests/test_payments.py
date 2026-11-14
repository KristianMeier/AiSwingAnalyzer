"""Buying credits: the test purchase, Stripe's webhook (signature, once only) and RevenueCat's webhook."""

import hashlib
import hmac
import json
import time

import pytest

from app.config import get_settings
from app.db.models import Purchase, User

PASSWORD = "a-long-enough-password"


def login(client) -> tuple[dict, str]:
    body = client.post("/api/auth/register", json={"email": "buyer@example.com", "password": PASSWORD}).json()
    return {"Authorization": f"Bearer {body['token']}"}, body["user"]["id"]


@pytest.fixture
def settings(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "stripe_webhook_secret", "whsec_test")
    monkeypatch.setattr(s, "revenuecat_webhook_auth", "rc-secret-value")
    return s


def test_mock_purchase_adds_ten_credits(client):
    headers, _ = login(client)
    res = client.post("/api/premium", headers=headers).json()
    assert res["type"] == "granted"
    assert res["balance"] == 15


def stripe_call(client, event: dict, secret="whsec_test"):
    payload = json.dumps(event).encode()
    t = int(time.time())
    sig = hmac.new(secret.encode(), f"{t}.".encode() + payload, hashlib.sha256).hexdigest()
    return client.post("/api/stripe/webhook", content=payload, headers={"stripe-signature": f"t={t},v1={sig}"})


def paid_checkout(user_id: str) -> dict:
    return {
        "id": "evt_1", "object": "event", "type": "checkout.session.completed",
        "data": {"object": {"id": "cs_test_1", "object": "checkout.session", "payment_status": "paid",
                            "client_reference_id": user_id}},
    }


def test_stripe_webhook_adds_credits_once(client, db, settings):
    _, user_id = login(client)
    assert stripe_call(client, paid_checkout(user_id)).json()["outcome"] == "granted"
    assert stripe_call(client, paid_checkout(user_id)).json()["outcome"] == "duplicate"
    assert db.query(User).one().credits == 15
    assert db.query(Purchase).one().provider_ref == "cs_test_1"


def test_stripe_webhook_with_a_wrong_signature_is_refused(client, settings):
    _, user_id = login(client)
    assert stripe_call(client, paid_checkout(user_id), secret="whsec_wrong").status_code == 400


def revenuecat_call(client, event: dict, auth="rc-secret-value"):
    return client.post("/api/revenuecat/webhook", json={"event": event}, headers={"Authorization": auth})


def test_revenuecat_purchase_adds_credits_once(client, db, settings):
    _, user_id = login(client)
    event = {"id": "e1", "type": "NON_RENEWING_PURCHASE", "product_id": "credits_10", "app_user_id": user_id,
             "transaction_id": "2000000123", "environment": "SANDBOX"}
    assert revenuecat_call(client, event).json()["outcome"] == "granted"
    assert revenuecat_call(client, event).json()["outcome"] == "duplicate"
    assert db.query(User).one().credits == 15


def test_revenuecat_ignores_other_events_and_wrong_secrets(client, settings):
    _, user_id = login(client)
    assert revenuecat_call(client, {"id": "e2", "type": "TEST"}).json()["outcome"] == "ignored"
    event = {"id": "e3", "type": "NON_RENEWING_PURCHASE", "product_id": "credits_999", "app_user_id": user_id, "transaction_id": "1"}
    assert revenuecat_call(client, event).json()["outcome"] == "ignored"
    assert revenuecat_call(client, {"type": "TEST"}, auth="wrong").status_code == 401
    assert revenuecat_call(client, {"type": "TEST"}, auth="Bearer rc-secret-value").status_code == 200
