import time
from collections.abc import Iterator

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app import config
from app.main import app, events, require_allowed_origin
from app.state import ConsoleState, Event

ALLOWED = {"origin": "http://localhost:5173"}


@pytest.fixture
def client(monkeypatch) -> Iterator[TestClient]:
    monkeypatch.setattr(config, "CAMERA_LOST_S", 60)  # no camera events in these tests
    with TestClient(app) as client:
        yield client


def test_backend_only_listens_on_this_computer():
    assert config.HOST == "127.0.0.1"


def test_allowlist():
    assert config.ALLOWED_ORIGINS == {
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    }


@pytest.mark.parametrize("origin", sorted(config.ALLOWED_ORIGINS))
def test_ws_accepts_allowed_origins(client, origin):
    with client.websocket_connect("/ws", headers={"origin": origin}) as ws:
        assert ws.receive_json()["type"] == "state"


@pytest.mark.parametrize(
    "headers",
    [{"origin": "http://evil.example"}, {"origin": "null"}, {"origin": ""}, {}],
    ids=["other-site", "null", "empty", "missing"],
)
def test_ws_rejects_other_origins(client, headers):
    with (
        pytest.raises(WebSocketDisconnect) as refused,
        client.websocket_connect("/ws", headers=headers),
    ):
        pass
    assert refused.value.code == 1008


def test_origin_check_also_works_on_http_routes():
    other = FastAPI()

    @other.get("/guarded", dependencies=[Depends(require_allowed_origin)])
    def guarded() -> str:
        return "ok"

    client = TestClient(other)
    assert client.get("/guarded", headers=ALLOWED).status_code == 200
    assert client.get("/guarded", headers={"origin": "http://evil.example"}).status_code == 403
    assert client.get("/guarded").status_code == 403


def test_health_needs_no_origin(client):
    assert client.get("/api/health").status_code == 200


def test_state_matches_the_contract(client):
    with client.websocket_connect("/ws", headers=ALLOWED) as ws:
        message = ws.receive_json()
    ConsoleState.model_validate(message)
    assert abs(message.pop("t") - time.time()) < 5
    assert message == {
        "type": "state",
        "links": {
            "backend": "OK",
            "cam": "LOST",
            "turret": "OFF",
            "sdr": "OFF",
            "adsb": "OFF",
            "input": "KEYBOARD",
        },
        "cam": {"fps": 0, "name": "iPhone", "hfov": 108.0, "source": "camera"},
        "zoom": {
            "level": 1.0,
            "target": 1.0,
            "base": 1.0,
            "max": 4.0,
            "ads": False,
            "kind": "DIGITAL",
            "presets": [1.0, 2.0, 4.0],
            "lens": 0.5,
            "hfov": 108.0,
        },
        "turret": {
            "pan": 0,
            "tilt": 0,
            "target_pan": 0,
            "target_tilt": 0,
            "slew": 0,
            "limits": {"pan": [-20, 20], "tilt": [-11, 11]},
        },
        "latency_ms": None,
        "mode": "DAY",
        "recording": False,
    }


def test_state_rate(client):
    with client.websocket_connect("/ws", headers=ALLOWED) as ws:
        ws.receive_json()
        start = time.monotonic()
        count = 0
        while time.monotonic() - start < 2:
            ws.receive_json()
            count += 1
    assert 24 <= count <= 36  # 15 per second over 2 seconds, within 20%


def test_published_event_reaches_every_console(client):
    event = Event(t=1.5, kind="CAM", text="Camera connected")
    with (
        client.websocket_connect("/ws", headers=ALLOWED) as first,
        client.websocket_connect("/ws", headers=ALLOWED) as second,
    ):
        for ws in (first, second):
            ws.receive_json()
        client.portal.call(events.publish, event)
        for ws in (first, second):
            messages = [ws.receive_json() for _ in range(5)]
            assert [m for m in messages if m["type"] == "event"] == [
                {"type": "event", "t": 1.5, "kind": "CAM", "text": "Camera connected"}
            ]


def test_commands_and_junk_are_ignored(client):
    with client.websocket_connect("/ws", headers=ALLOWED) as ws:
        ws.send_json({"type": "rate", "pan": 30.0, "tilt": 0.0})
        ws.send_json({"type": "unknown"})
        ws.send_text("not json")
        ws.send_bytes(b"\x00\xff")
        for _ in range(10):
            message = ws.receive_json()
            assert message["type"] == "state"
            assert message["turret"]["pan"] == 0


def test_a_closed_console_is_forgotten(client):
    with client.websocket_connect("/ws", headers=ALLOWED) as ws:
        ws.receive_json()
        assert len(events._queues) == 1
    deadline = time.monotonic() + 2
    while events._queues and time.monotonic() < deadline:
        time.sleep(0.01)
    assert not events._queues
