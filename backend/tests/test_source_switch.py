"""V2: the operator switches between the live camera and a test clip, without a restart.
Clips are made here: no footage in the repo."""

import asyncio
import json
import logging
import time

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import config, main
from app.main import app
from app.state import ConsoleState
from app.video import capture
from app.video import clip as clip_module
from app.video.capture import Camera
from app.video.zoom import DigitalZoom

ORIGIN = "http://localhost:5173"
# A clip name that must never leave the backend.
SECRET = "Sams-holiday-footage.mov"
REFUSED = "Refused a test clip command: not one of the clips in backend/clips."


def write_clip(path, frames: int = 10, size=(160, 90)) -> None:
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), 30, size)
    for i in range(frames):
        writer.write(np.full((size[1], size[0], 3), 10 * i, np.uint8))
    writer.release()


@pytest.fixture
def clips(tmp_path, monkeypatch):
    """A clips folder holding one clip, SECRET."""
    folder = tmp_path / "clips"
    folder.mkdir()
    write_clip(folder / SECRET)
    monkeypatch.setattr(config, "CLIPS_DIR", folder)
    monkeypatch.setattr(clip_module, "_last_problem", None)
    return folder


def run(scenario) -> list[str]:
    sent: list[str] = []

    async def main_() -> None:
        camera = Camera(on_event=sent.append, zoom=DigitalZoom((1.0,), 0.15))
        camera.start()
        try:
            await scenario(camera)
        finally:
            await camera.stop()

    asyncio.run(main_())
    return sent


async def until(condition, timeout: float = 3) -> None:
    async with asyncio.timeout(timeout):
        while not condition():
            await asyncio.sleep(0.005)


def wait_for(condition, timeout: float = 3) -> None:
    deadline = time.monotonic() + timeout
    while not condition():
        assert time.monotonic() < deadline
        time.sleep(0.01)


def test_clips_lists_only_mov_and_mp4_names_directly_inside_the_folder(clips):
    for name in ["b.mp4", "C.MOV", "notes.txt", "clip.mov.txt", ".hidden.mov", "._b.mp4"]:
        (clips / name).write_bytes(b"x")
    (clips / "folder.mov").mkdir()
    (clips / "sub").mkdir()
    (clips / "sub" / "inner.mov").write_bytes(b"x")
    with TestClient(app) as client:
        response = client.get("/api/clips", headers={"origin": ORIGIN})
    assert response.status_code == 200
    assert response.json() == {"clips": ["C.MOV", SECRET, "b.mp4"]}


def test_no_clips_folder_lists_nothing(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "CLIPS_DIR", tmp_path / "missing")
    with TestClient(app) as client:
        assert client.get("/api/clips", headers={"origin": ORIGIN}).json() == {"clips": []}


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"origin": "http://evil.example"},
        # Sec-Fetch-Site vouches only for the page's own address, which must be allowed.
        {"sec-fetch-site": "same-origin", "host": "evil.example"},
        {"sec-fetch-site": "same-origin", "host": "localhost:9999"},
        {"sec-fetch-site": "cross-site", "host": "localhost:5173"},
        {"sec-fetch-site": "none", "host": "localhost:5173"},  # typed in the address bar
        {"sec-fetch-site": "same-site", "host": "localhost:5173"},
    ],
)
def test_clips_refuses_other_origins(clips, headers):
    with TestClient(app) as client:
        assert client.get("/api/clips", headers=headers).status_code == 403


def test_the_console_fetching_from_its_own_address_is_allowed(clips):
    """Browsers send no Origin on a same-origin GET, only Sec-Fetch-Site."""
    headers = {"sec-fetch-site": "same-origin", "host": "localhost:5173"}
    with TestClient(app) as client:
        assert client.get("/api/clips", headers=headers).json() == {"clips": [SECRET]}


def test_switching_releases_the_camera_and_switching_back_reopens_it(clips, fake_camera):
    fake_camera.plugged_in = True

    async def scenario(camera):
        await until(lambda: camera.link == "OK")
        assert (camera.source, camera.name) == ("camera", "iPhone")
        camera.switch(clips / SECRET)
        await until(lambda: camera.source == "clip")
        assert (fake_camera.opened, fake_camera.released) == (1, 1)
        assert (camera.link, camera.name) == ("OK", "Clip")
        await asyncio.sleep(0.3)  # longer than CAMERA_LOST_S
        assert camera.link == "OK"
        camera.switch(None)
        await until(lambda: camera.source == "camera")
        assert (fake_camera.opened, fake_camera.released) == (2, 1)
        assert (camera.link, camera.name) == ("OK", "iPhone")

    events = run(scenario)
    assert events == ["Camera connected", "Switched to test clip", "Back to live camera"]


def test_a_slow_camera_open_on_switching_back_is_not_camera_lost(clips, fake_camera, monkeypatch):
    fake_camera.plugged_in = True
    slow = False

    def open_camera():
        if slow:
            time.sleep(0.5)  # longer than CAMERA_LOST_S
        return fake_camera.open()

    monkeypatch.setattr(capture, "open_camera", open_camera)

    async def scenario(camera):
        nonlocal slow
        await until(lambda: camera.link == "OK")
        camera.switch(clips / SECRET)
        await until(lambda: camera.source == "clip")
        slow = True
        camera.switch(None)
        links = []
        while camera.source != "camera":
            links.append(camera.link)
            await asyncio.sleep(0.01)
        # The clip's last frame stays labelled as the clip until the camera's first frame.
        assert set(links) == {"OK"} and len(links) > 30

    events = run(scenario)
    assert events == ["Camera connected", "Switched to test clip", "Back to live camera"]


def test_a_failed_switch_back_is_camera_lost_and_keeps_trying(clips, fake_camera):
    fake_camera.plugged_in = True

    async def scenario(camera):
        await until(lambda: camera.link == "OK")
        camera.switch(clips / SECRET)
        await until(lambda: camera.source == "clip")
        fake_camera.plugged_in = False
        camera.switch(None)
        await until(lambda: camera.link == "LOST")
        assert camera.source == "camera"  # nothing on screen: what it's trying to open
        fake_camera.plugged_in = True
        await until(lambda: camera.link == "OK")

    events = run(scenario)
    assert events == ["Camera connected", "Switched to test clip", "Camera lost", "Camera connected"]


def test_switching_from_no_camera_to_a_clip(clips, fake_camera):
    async def scenario(camera):
        await asyncio.sleep(0.3)
        assert camera.link == "LOST"
        camera.switch(clips / SECRET)
        await until(lambda: camera.link == "OK")
        assert camera.source == "clip"

    assert run(scenario) == ["Camera lost", "Switched to test clip"]


def test_startup_is_always_the_live_camera(clips, fake_camera, monkeypatch):
    fake_camera.plugged_in = True
    monkeypatch.setattr(config, "CAMERA_SOURCE", "camera")
    for _ in range(2):  # a clip playing when the backend stops doesn't carry over
        with TestClient(app):
            wait_for(lambda: main.camera.link == "OK")
            assert main.camera.source == "camera"
            assert fake_camera.opened >= 1
            main.camera.switch(clips / SECRET)
            wait_for(lambda: main.camera.source == "clip")
    assert fake_camera.opened == 2


def test_the_env_override_still_starts_on_a_clip(clips, monkeypatch):
    monkeypatch.setattr(config, "CAMERA_SOURCE", "file")
    monkeypatch.setattr(config, "VIDEO_FILE", clips / SECRET)

    async def scenario(camera):
        await until(lambda: camera.link == "OK")
        assert (camera.source, camera.name) == ("clip", "Clip")

    assert run(scenario) == ["Camera connected"]


def states(ws, count: int) -> list[ConsoleState]:
    messages = [json.loads(ws.receive_text()) for _ in range(count)]
    return [ConsoleState.model_validate(m) for m in messages if m["type"] == "state"]


def receive_until(ws, condition, limit: int = 200) -> list[str]:
    """Messages until one passes `condition`. Fails if none does."""
    seen = []
    for _ in range(limit):
        seen.append(ws.receive_text())
        if condition(json.loads(seen[-1])):
            return seen
    raise AssertionError("never happened")


def test_switching_from_the_console(clips, fake_camera, caplog, capfd):
    fake_camera.plugged_in = True
    with (
        caplog.at_level(logging.DEBUG),
        TestClient(app) as client,
        client.websocket_connect("/ws", headers={"origin": ORIGIN}) as ws,
    ):
        names = client.get("/api/clips", headers={"origin": ORIGIN}).json()["clips"]
        assert names == [SECRET]
        seen = receive_until(ws, lambda m: m["type"] == "state" and m["links"]["cam"] == "OK")
        ws.send_text(json.dumps({"type": "source", "mode": "clip", "clip": SECRET}))
        seen += receive_until(ws, lambda m: m["type"] == "state" and m["cam"]["source"] == "clip")
        clip_state = ConsoleState.model_validate_json(seen[-1])
        assert (clip_state.cam.name, clip_state.links.cam) == ("Clip", "OK")
        ws.send_text(json.dumps({"type": "source", "mode": "camera"}))
        seen += receive_until(ws, lambda m: m["type"] == "state" and m["cam"]["source"] == "camera")
        seen += [ws.receive_text() for _ in range(5)]
    events = [json.loads(m)["text"] for m in seen if json.loads(m)["type"] == "event"]
    # "Camera connected" may come before the console connects.
    assert [e for e in events if e != "Camera connected"] == [
        "Switched to test clip",
        "Back to live camera",
    ]
    assert all(json.loads(m)["kind"] == "CAM" for m in seen if json.loads(m)["type"] == "event")
    out, err = capfd.readouterr()
    for text in [*seen, caplog.text, out, err]:
        assert SECRET not in text  # the name only ever goes out in /api/clips
        assert str(clips) not in text


BAD_NAMES = [
    "../config.py",
    "..\\config.py",
    "..",
    "/etc/passwd",
    "clips/" + SECRET,
    SECRET + "/..",
    "sub\\" + SECRET,
    "not-there.mov",
    "",
    "SAMS-HOLIDAY-FOOTAGE.MOV",  # not exactly a listed name
]


def test_names_not_in_the_list_are_refused_and_change_nothing(clips, fake_camera, caplog, capfd):
    fake_camera.plugged_in = True
    absolute = str(clips / SECRET)
    bad = [*BAD_NAMES, absolute]
    with (
        caplog.at_level(logging.DEBUG),
        TestClient(app) as client,
        client.websocket_connect("/ws", headers={"origin": ORIGIN}) as ws,
    ):
        receive_until(ws, lambda m: m["type"] == "state" and m["links"]["cam"] == "OK")
        for name in bad:
            ws.send_text(json.dumps({"type": "source", "mode": "clip", "clip": name}))
        ws.send_text(json.dumps({"type": "source", "mode": "clip"}))  # no name at all
        ws.send_text(json.dumps({"type": "source", "mode": "clip", "clip": None}))
        time.sleep(0.5)
        later = [ws.receive_text() for _ in range(10)]
    assert main.camera.source == "camera"
    assert main.camera._clip is None
    assert fake_camera.opened == 1 and fake_camera.released == 1  # released only at shutdown
    after = [ConsoleState.model_validate_json(m) for m in later if '"state"' in m]
    assert {s.cam.source for s in after} == {"camera"}
    assert not [m for m in later if '"event"' in m]
    refusals = [r.getMessage() for r in caplog.records if r.getMessage() == REFUSED]
    assert len(refusals) == len(bad) + 2
    out, err = capfd.readouterr()
    for text in [*later, caplog.text, out, err]:
        for name in [n for n in bad if len(n) > 2]:
            assert name not in text
        assert "config.py" not in text and "passwd" not in text
