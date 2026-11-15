"""Trying the app without an account: a guest, upgrading to a real account, and the limits."""

from datetime import UTC, datetime, timedelta

from app.db.models import User
from app.services.users import delete_users, old_guest_ids
from app.swing_core.quota import GUEST_CREDITS, STARTING_CREDITS

PASSWORD = "a-long-enough-password"


def guest(client) -> tuple[dict, dict]:
    body = client.post("/api/auth/guest").json()
    return {"Authorization": f"Bearer {body['token']}"}, body["user"]


def test_a_guest_gets_one_credit_and_can_use_the_api(client):
    headers, user = guest(client)
    assert user["isGuest"] is True
    assert user["credits"] == GUEST_CREDITS
    assert user["email"].endswith("@guest.invalid")
    assert client.get("/api/account", headers=headers).json()["isGuest"] is True


def test_a_guest_cannot_log_in_with_the_made_up_email(client):
    _, user = guest(client)
    # The made-up email is not even a valid address, and no password is known: logging in never works.
    assert client.post("/api/auth/login", json={"email": user["email"], "password": PASSWORD}).status_code in (400, 401)


def test_creating_an_account_keeps_the_guest_and_gives_the_starting_credits(client):
    headers, user = guest(client)
    res = client.post("/api/auth/upgrade", json={"email": "Real@Example.com", "password": PASSWORD}, headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert body["user"]["id"] == user["id"]  # the same account, so the analyses are kept
    assert body["user"]["email"] == "real@example.com"
    assert body["user"]["isGuest"] is False
    assert body["user"]["credits"] == STARTING_CREDITS
    assert client.post("/api/auth/login", json={"email": "real@example.com", "password": PASSWORD}).status_code == 200


def test_upgrade_with_a_taken_email_is_refused_and_a_normal_account_cannot_upgrade(client):
    client.post("/api/auth/register", json={"email": "taken@example.com", "password": PASSWORD})
    headers, _ = guest(client)
    taken = client.post("/api/auth/upgrade", json={"email": "taken@example.com", "password": PASSWORD}, headers=headers)
    assert taken.status_code == 409
    token = client.post("/api/auth/login", json={"email": "taken@example.com", "password": PASSWORD}).json()["token"]
    normal = client.post(
        "/api/auth/upgrade", json={"email": "x@example.com", "password": PASSWORD}, headers={"Authorization": f"Bearer {token}"}
    )
    assert normal.status_code == 409


def test_at_most_five_guests_per_ip_per_day(client):
    for _ in range(5):
        assert client.post("/api/auth/guest").status_code == 201
    assert client.post("/api/auth/guest").status_code == 429


def test_guests_older_than_two_weeks_are_found_and_deleted(client, db):
    guest(client)
    old = db.query(User).one()
    old.created_at = datetime.now(UTC) - timedelta(days=15)
    db.commit()
    ids = old_guest_ids(db)
    assert ids == [old.id]
    delete_users(db, ids)
    assert db.query(User).count() == 0
