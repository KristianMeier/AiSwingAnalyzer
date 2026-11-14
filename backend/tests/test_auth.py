"""Sign-up, login, tokens and the account endpoint."""

import uuid
from datetime import UTC, datetime, timedelta

from app.services.tokens import create_token, read_token
from app.swing_core.quota import STARTING_CREDITS

PASSWORD = "a-long-enough-password"


def register(client, email="kim@example.com", password=PASSWORD):
    return client.post("/api/auth/register", json={"email": email, "password": password})


def test_register_gives_a_token_and_the_starting_credits(client):
    res = register(client, email="  Kim@Example.com ")
    assert res.status_code == 201
    body = res.json()
    assert body["user"]["email"] == "kim@example.com"  # stored in lower case, without spaces
    assert body["user"]["credits"] == STARTING_CREDITS
    assert body["expiresInDays"] == 30
    assert read_token(body["token"]) == uuid.UUID(body["user"]["id"])


def test_the_same_email_cannot_sign_up_twice(client):
    register(client)
    res = register(client, email="KIM@example.com")
    assert res.status_code == 409
    assert res.json() == {"error": "An account with this email already exists."}


def test_bad_input_is_explained(client):
    res = register(client, password="short")
    assert res.status_code == 400
    assert "password" in res.json()["error"]


def test_login_with_right_and_wrong_password(client):
    register(client)
    ok = client.post("/api/auth/login", json={"email": "KIM@example.com", "password": PASSWORD})
    assert ok.status_code == 200
    assert ok.json()["user"]["email"] == "kim@example.com"
    wrong = client.post("/api/auth/login", json={"email": "kim@example.com", "password": "not-the-password"})
    unknown = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": PASSWORD})
    # Same answer for a wrong password and an unknown email: nobody can find out who has an account.
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json() == {"error": "Wrong email or password."}


def test_the_old_mobile_addresses_still_work(client):
    assert client.post("/api/mobile/register", json={"email": "app@example.com", "password": PASSWORD}).status_code == 201
    assert client.post("/api/mobile/login", json={"email": "app@example.com", "password": PASSWORD}).status_code == 200


def test_account_needs_a_valid_token(client):
    token = register(client).json()["token"]
    me = client.get("/api/account", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["credits"] == STARTING_CREDITS
    assert client.get("/api/account").status_code == 401
    assert client.get("/api/account", headers={"Authorization": "Bearer forged"}).status_code == 401


def test_tokens_expire_after_30_days():
    user_id = uuid.uuid4()
    old = create_token(user_id, now=datetime.now(UTC) - timedelta(days=31))
    assert read_token(old) is None
    assert read_token(create_token(user_id)) == user_id


def test_too_many_login_attempts_are_refused(client):
    for _ in range(20):
        client.post("/api/auth/login", json={"email": "x@example.com", "password": PASSWORD})
    res = client.post("/api/auth/login", json={"email": "x@example.com", "password": PASSWORD})
    assert res.status_code == 429
