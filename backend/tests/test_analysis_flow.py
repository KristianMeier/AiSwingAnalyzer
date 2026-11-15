"""One analysis from start to finish through the API: start, upload, finish (measure + Claude), read, chat, delete.

Uses the synthetic down-the-line swing from swing-core's golden data, the fake storage and the fake Claude.
"""

import json
from pathlib import Path

import pytest

from app.services.claude import use_claude
from app.services.storage import use_storage
from tests.fakes import JPEG, FakeClaude, FakeStorage

GOLDEN = json.loads((Path(__file__).parents[2] / "packages/swing-core/fixtures/golden.json").read_text(encoding="utf-8"))
SWING = next(c for c in GOLDEN["metrics"] if c["name"] == "synthetic down-the-line swing")
FACE_ON = next(c for c in GOLDEN["metrics"] if c["name"] == "synthetic face-on swing (rejected)")
PASSWORD = "a-long-enough-password"


@pytest.fixture
def storage():
    s = FakeStorage()
    use_storage(s)
    yield s
    use_storage(None)


@pytest.fixture
def claude():
    c = FakeClaude()
    use_claude(c)
    yield c
    use_claude(None)


def login(client, email="golfer@example.com") -> dict:
    token = client.post("/api/auth/register", json={"email": email, "password": PASSWORD}).json()["token"]
    return {"Authorization": f"Bearer {token}"}


def start(client, headers, swing=SWING, mode="auto"):
    frames = [{"width": f["width"], "height": f["height"], "timeMs": i * 100} for i, f in enumerate(swing["frames"])]
    return client.post("/api/analyses", json={"mode": mode, "frames": frames, "clipName": "my swing.mov"}, headers=headers)


def upload_all(storage, user_id, analysis_id, n):
    for i in range(n):
        storage.files[f"{user_id}/{analysis_id}/{i:02d}.jpg"] = JPEG


def poses(swing=SWING):
    return [{"idx": i, "landmarks": f["landmarks"]} for i, f in enumerate(swing["frames"])]


def credits(client, headers) -> int:
    return client.get("/api/account", headers=headers).json()["credits"]


def test_a_full_analysis(client, storage, claude):
    headers = login(client)
    user_id = client.get("/api/account", headers=headers).json()["id"]

    started = start(client, headers)
    assert started.status_code == 201
    body = started.json()
    assert body["kind"] == "paid"  # new accounts have credits, so they get the full analysis
    assert len(body["uploads"]) == len(SWING["frames"])
    assert credits(client, headers) == 4  # 5 starting credits - 1

    upload_all(storage, user_id, body["id"], len(SWING["frames"]))
    done = client.post(f"/api/analyses/{body['id']}/complete", json={"poses": poses()}, headers=headers)
    assert done.status_code == 200, done.text

    # Claude got the tour pro and the golfer for each position, and the stronger model.
    call = claude.calls[0]
    assert call["model"] == "claude-sonnet-5-5"
    assert call["effort"] == "high"  # a full analysis looks deeper
    assert any("halfway" in label for label in call["images"])  # extra images from between the key positions
    assert "do NOT quote" in call["user_text"]  # the numbers are background only
    assert call["images"][:2] == ["address, tour pro", "address, you"]

    view = client.get(f"/api/analyses/{body['id']}", headers=headers).json()
    assert view["status"] == "complete"
    assert view["checks"] == SWING["expected"]["score"]["checks"]  # the server's own measurement
    result = view["result"]
    assert result["headline"] == "A solid base with room to grow"
    assert result["priorityFix"]["steps"][0].startswith("Feel your seat")
    assert result["priorityFix"]["drill"]["youtube_url"].startswith("https://www.youtube.com/results?search_query=")
    assert result["tips"][0]["title"] == "Fuller turn"
    assert result["practicePlan"][0]["title"] == "Slow swings"
    # The old shape is still there for the app already in TestFlight: the priority fix first, then the tips.
    assert [i["title"] for i in result["issues"]] == ["Stay down through the shot", "Fuller turn"]
    top = next(f for f in view["keyFrames"] if f["name"] == "top")
    assert 0 < top["crop"]["w"] <= 1 and len(top["skeleton"]) == 33
    assert {f["name"] for f in view["keyFrames"]} == {"address", "top", "impact", "finish"}
    assert view["keyFrames"][0]["proUrl"].startswith("/tour-pro/")

    chat = client.post(f"/api/analyses/{body['id']}/chat", json={"message": "How do I fix it?"}, headers=headers)
    assert chat.text == "Keep your spine angle."
    assert credits(client, headers) == 3
    messages = client.get(f"/api/analyses/{body['id']}", headers=headers).json()["messages"]
    assert [m["role"] for m in messages] == ["user", "assistant"]

    assert len(client.get("/api/analyses", headers=headers).json()["analyses"]) == 1


def test_a_clip_filmed_from_the_front_is_refused_and_the_credit_comes_back(client, storage, claude):
    headers = login(client)
    user_id = client.get("/api/account", headers=headers).json()["id"]
    body = start(client, headers, swing=FACE_ON).json()
    upload_all(storage, user_id, body["id"], len(FACE_ON["frames"]))
    res = client.post(f"/api/analyses/{body['id']}/complete", json={"poses": poses(FACE_ON)}, headers=headers)
    assert res.status_code == 422
    assert "filmed from the front" in res.json()["error"]
    assert credits(client, headers) == 5
    assert storage.files == {}
    assert claude.calls == []


def test_a_missing_image_is_refused(client, storage, claude):
    headers = login(client)
    body = start(client, headers).json()
    res = client.post(f"/api/analyses/{body['id']}/complete", json={"poses": poses()}, headers=headers)
    assert res.status_code == 400
    assert "was not uploaded" in res.json()["error"]


def test_when_claude_fails_the_measurements_are_kept_and_it_can_be_retried(client, storage, claude):
    headers = login(client)
    user_id = client.get("/api/account", headers=headers).json()["id"]
    body = start(client, headers).json()
    upload_all(storage, user_id, body["id"], len(SWING["frames"]))
    claude.fail_with = "The AI coach is busy right now."
    res = client.post(f"/api/analyses/{body['id']}/complete", json={"poses": poses()}, headers=headers)
    assert res.status_code == 502
    view = client.get(f"/api/analyses/{body['id']}", headers=headers).json()
    assert view["status"] == "failed"
    assert view["checks"] is not None

    claude.fail_with = None
    retry = client.post(f"/api/analyses/{body['id']}/complete", json={}, headers=headers)
    assert retry.status_code == 200
    assert credits(client, headers) == 4  # the retry did not cost another credit


def test_the_free_analysis_once_credits_are_gone(client, db, storage, claude):
    from app.db.models import User

    headers = login(client)
    user = db.query(User).one()
    user.credits = 0
    db.commit()
    first = start(client, headers)
    assert first.status_code == 201
    assert first.json()["kind"] == "free"
    second = start(client, headers)
    assert second.status_code == 402
    assert "free analysis" in second.json()["error"]


def test_chat_without_credits_is_refused(client, db, storage, claude):
    from app.db.models import User

    headers = login(client)
    user_id = client.get("/api/account", headers=headers).json()["id"]
    body = start(client, headers).json()
    upload_all(storage, user_id, body["id"], len(SWING["frames"]))
    client.post(f"/api/analyses/{body['id']}/complete", json={"poses": poses()}, headers=headers)
    user = db.query(User).one()
    user.credits = 0
    db.commit()
    res = client.post(f"/api/analyses/{body['id']}/chat", json={"message": "Hi"}, headers=headers)
    assert res.status_code == 402


def test_someone_elses_analysis_is_not_found(client, storage, claude):
    owner = login(client, "owner@example.com")
    other = login(client, "other@example.com")
    body = start(client, owner).json()
    assert client.get(f"/api/analyses/{body['id']}", headers=other).status_code == 404


def test_deleting_the_account_deletes_everything(client, storage, claude):
    headers = login(client)
    user_id = client.get("/api/account", headers=headers).json()["id"]
    body = start(client, headers).json()
    upload_all(storage, user_id, body["id"], len(SWING["frames"]))
    res = client.delete("/api/account", headers=headers)
    assert res.json() == {"deleted": True, "images": len(SWING["frames"])}
    assert storage.files == {}
    assert client.get("/api/account", headers=headers).status_code == 401
