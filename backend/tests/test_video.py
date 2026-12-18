import asyncio
import runpy
import threading
import time
from types import SimpleNamespace

import cv2
import pytest
from fastapi.testclient import TestClient

from app import config
from app.main import app, camera, video
from app.state import ConsoleState
from app.video import capture
from app.video.capture import Camera

ORIGIN = "http://localhost:5173"


async def until(condition, timeout: float = 2) -> None:
    async with asyncio.timeout(timeout):
        while not condition():
            await asyncio.sleep(0.005)


def run(scenario) -> list[str]:
    """Runs a scenario against a started camera. Returns the events it sent."""
    sent: list[str] = []

    async def main() -> None:
        camera = Camera(on_event=sent.append)
        camera.start()
        try:
            await scenario(camera)
        finally:
            await camera.stop()

    asyncio.run(main())
    return sent


def test_config_values():
    values = runpy.run_path(config.__file__)
    assert values["CAMERA_NAME"] == "Osmo Pocket 3"
    assert values["FRAME_SIZE"] == (1920, 1080)
    assert values["JPEG_QUALITY"] == 80
    assert values["CAMERA_RETRY_S"] == 2
    assert values["CAMERA_LOST_S"] == 2


def test_lost_then_ok_then_lost_then_ok(fake_camera):
    async def scenario(camera):
        assert camera.link == "LOST"
        assert camera.fps == 0
        await asyncio.sleep(0.5)  # several retries
        assert camera.link == "LOST"

        fake_camera.plugged_in = True
        await until(lambda: camera.link == "OK")
        await asyncio.sleep(0.5)  # many frames
        assert camera.fps > 10

        fake_camera.plugged_in = False
        unplugged = time.monotonic()
        await until(lambda: camera.link == "LOST")
        assert 0.15 < time.monotonic() - unplugged < 0.4
        await asyncio.sleep(0.5)

        fake_camera.plugged_in = True
        await until(lambda: camera.link == "OK")

    assert run(scenario) == ["Camera lost", "Camera connected"] * 2


def test_every_retry_refreshes_the_camera_list_on_the_main_thread(fake_camera):
    """Otherwise macOS never tells us that the camera was plugged back in."""

    async def scenario(_):
        await asyncio.sleep(0.3)

    run(scenario)
    assert len(fake_camera.refreshed_on) > 3
    assert set(fake_camera.refreshed_on) == {"MainThread"}


def test_a_slow_client_gets_only_the_newest_frame(fake_camera):
    fake_camera.plugged_in = True

    async def scenario(camera):
        frames = camera.frames()
        first = await anext(frames)
        await asyncio.sleep(0.2)
        newest = camera._newest
        second = await anext(frames)
        assert second is newest
        assert second is not first
        assert second is not await anext(frames)

    run(scenario)


def test_each_frame_is_encoded_once_however_many_clients(fake_camera, monkeypatch):
    fake_camera.plugged_in = True
    encoded = []
    encode = cv2.imencode

    def counting_encode(*args):
        encoded.append(args[2])
        return encode(*args)

    monkeypatch.setattr(cv2, "imencode", counting_encode)

    async def scenario(camera):
        async def take(count: int) -> list[bytes]:
            frames = camera.frames()
            return [await anext(frames) for _ in range(count)]

        clients = await asyncio.gather(*(take(20) for _ in range(5)))
        for frames in clients:
            assert len({id(frame) for frame in frames}) == 20
        shared = {id(frame) for frame in clients[0]} & {id(frame) for frame in clients[4]}
        assert len(shared) > 10

    run(scenario)
    assert len(encoded) == fake_camera.frames_read
    assert encoded[0] == [cv2.IMWRITE_JPEG_QUALITY, 80]


def test_a_lost_camera_shows_no_old_frame(fake_camera):
    fake_camera.plugged_in = True

    async def scenario(camera):
        await until(lambda: camera.link == "OK")
        fake_camera.plugged_in = False
        await until(lambda: camera.link == "LOST")
        with pytest.raises(TimeoutError):
            await asyncio.wait_for(anext(camera.frames()), 0.1)

    run(scenario)


def test_shutdown_releases_the_camera(fake_camera):
    fake_camera.plugged_in = True
    with TestClient(app):
        deadline = time.monotonic() + 2
        while camera.link != "OK" and time.monotonic() < deadline:
            time.sleep(0.01)
        assert camera.link == "OK"
    assert (fake_camera.opened, fake_camera.released) == (1, 1)
    assert "camera" not in [thread.name for thread in threading.enumerate()]


class FakeDevice:
    def __init__(self, name: str, unique_id: str) -> None:
        self.localizedName = lambda: name
        self.uniqueID = lambda: unique_id


MACBOOK = FakeDevice("MacBook Pro Camera", "6C707041")
POCKET = FakeDevice("OsmoPocket3", "0x21000002ca30023")


@pytest.mark.parametrize(
    ("devices", "opened"),
    [([], []), ([MACBOOK], []), ([POCKET], [0]), ([MACBOOK, POCKET], [0])],
    ids=["none", "only-the-laptop", "only-ours", "laptop-listed-first"],
)
def test_only_ever_opens_our_camera(monkeypatch, real_open_camera, devices, opened):
    indexes = []

    class FakeCapture:
        def __init__(self, index: int) -> None:
            indexes.append(index)

        isOpened = staticmethod(lambda: True)
        set = staticmethod(lambda *_: True)

    lister = SimpleNamespace(devicesWithMediaType_=lambda _: devices)
    monkeypatch.setattr(capture, "AVCaptureDevice", lister)
    monkeypatch.setattr(cv2, "VideoCapture", FakeCapture)
    real_open_camera()
    assert indexes == opened


@pytest.mark.parametrize("headers", [{}, {"origin": "http://evil.example"}])
def test_video_refuses_other_origins(headers):
    with TestClient(app) as client:
        assert client.get("/video.mjpg", headers=headers).status_code == 403


def test_video_stream(fake_camera):
    fake_camera.plugged_in = True

    async def scenario(_):
        camera.start()
        try:
            response = await video(ORIGIN)
            assert response.status_code == 200
            assert response.headers["access-control-allow-origin"] == ORIGIN
            assert response.headers["content-type"] == (
                "multipart/x-mixed-replace; boundary=frame"
            )
            body = b""
            async for chunk in response.body_iterator:
                body += chunk
                if body.count(b"--frame") == 4:
                    break
        finally:
            await camera.stop()
        assert body.startswith(b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ")
        assert body.count(b"\xff\xd8\xff") == 3

    run(scenario)


def test_state_carries_the_camera(fake_camera):
    fake_camera.plugged_in = True
    headers = {"origin": ORIGIN}
    with TestClient(app) as client, client.websocket_connect("/ws", headers=headers) as ws:
        messages = [ws.receive_json() for _ in range(12)]
    states = [ConsoleState.model_validate(m) for m in messages if m["type"] == "state"]
    assert states[-1].links.cam == "OK"
    assert states[-1].cam.name == "Osmo Pocket 3"
    assert states[-1].cam.fps > 0
    assert states[-1].zoom.level == 1
