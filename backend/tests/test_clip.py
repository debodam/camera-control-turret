"""V1: a recorded clip stands in for the camera. Clips are made here: no footage in the repo."""

import asyncio
import logging
import runpy
import time

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import config, main
from app.main import app
from app.state import ConsoleState
from app.video import clip as clip_module
from app.video.capture import Camera
from app.video.zoom import DigitalZoom

ORIGIN = "http://localhost:5173"
# A file name that must never leave the backend.
SECRET = "Sams-holiday-footage"


def write_clip(path, frames: int = 15, size=(160, 90), fps: float = 30) -> None:
    """Frame i is filled with the value 10 * i (mod 256), so a frame says where it came from."""
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"MJPG"), fps, size)
    for i in range(frames):
        writer.write(np.full((size[1], size[0], 3), 10 * i % 256, np.uint8))
    writer.release()


@pytest.fixture
def clip_file(tmp_path, monkeypatch):
    path = tmp_path / f"{SECRET}.avi"
    monkeypatch.setattr(config, "CAMERA_SOURCE", "file")
    monkeypatch.setattr(config, "VIDEO_FILE", path)
    monkeypatch.setattr(clip_module, "_last_problem", None)
    return path


def run(scenario) -> list[str]:
    sent: list[str] = []

    async def main_() -> None:
        camera = Camera(on_event=sent.append, zoom=DigitalZoom((1.0, 2.0), 0.15))
        camera.start()
        try:
            await scenario(camera)
        finally:
            await camera.stop()

    asyncio.run(main_())
    return sent


async def until(condition, timeout: float = 2) -> None:
    async with asyncio.timeout(timeout):
        while not condition():
            await asyncio.sleep(0.005)


def value(jpeg: bytes) -> int:
    """The frame's index, from its fill value."""
    frame = cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)
    return round(float(frame.mean()) / 10)


def test_config_defaults_and_environment_overrides(monkeypatch):
    values = runpy.run_path(config.__file__)
    assert values["CAMERA_SOURCE"] == "camera"
    assert values["VIDEO_DISPLAY_NAME"] == "Clip"
    assert values["VIDEO_FILE"] == config.Path(config.__file__).parent.parent / "clips/test1.mov"

    monkeypatch.setenv("CAMERA_SOURCE", "file")
    monkeypatch.setenv("VIDEO_FILE", "clips/other.mov")
    values = runpy.run_path(config.__file__)
    assert values["CAMERA_SOURCE"] == "file"
    assert values["VIDEO_FILE"] == config.Path(config.__file__).parent.parent / "clips/other.mov"
    monkeypatch.setenv("VIDEO_FILE", "/elsewhere/clip.mov")
    assert str(runpy.run_path(config.__file__)["VIDEO_FILE"]) == "/elsewhere/clip.mov"


def test_clips_are_never_committed():
    ignored = (config.Path(config.__file__).parent.parent.parent / ".gitignore").read_text()
    assert "backend/clips/" in ignored.splitlines()


def test_plays_in_real_time_not_as_fast_as_it_decodes(clip_file):
    write_clip(clip_file, frames=60, fps=30)

    async def scenario(camera):
        await until(lambda: camera.link == "OK")
        frames = camera.frames()
        await anext(frames)
        start, count = time.monotonic(), 0
        while time.monotonic() - start < 1.5:
            await anext(frames)
            count += 1
        assert 40 <= count <= 46  # 45 frames in 1.5 s at 30 FPS
        assert 27 <= camera.fps <= 31

    assert run(scenario) == ["Camera connected"]


def test_loops_back_to_frame_0_with_no_events_and_no_stall(clip_file):
    write_clip(clip_file, frames=15, fps=30)

    async def scenario(camera):
        await until(lambda: camera.link == "OK")
        frames = camera.frames()
        seen, gaps = [], []
        last = time.monotonic()
        for _ in range(40):
            seen.append(value(await anext(frames)))
            now = time.monotonic()
            gaps.append(now - last)
            last = now
        start = seen.index(14) + 1
        assert seen[start : start + 16] == [*range(15), 0]
        assert max(gaps[1:]) < 0.07  # never more than about 2 frames
        assert camera.fps >= 27

    assert run(scenario) == ["Camera connected"]


@pytest.mark.parametrize(
    ("make", "logged"),
    [
        (lambda p: write_clip(p, size=(90, 160)), "portrait (90 x 160); it must be landscape 16:9"),
        (lambda p: write_clip(p, size=(160, 120)), "160 x 120 isn't 16:9"),
        (lambda p: p.write_bytes(b"this is not a video" * 100), "can't be decoded"),
    ],
)
def test_a_clip_that_cant_be_used_is_cam_lost_with_one_log_line(clip_file, make, logged, caplog):
    make(clip_file)

    async def scenario(camera):
        await asyncio.sleep(0.4)  # several retries
        assert camera.link == "LOST"

    with caplog.at_level(logging.WARNING):
        # Like the camera: it starts LOST, so the only event is the one at startup.
        assert run(scenario) == ["Camera lost"]
    lines = [r.getMessage() for r in caplog.records if r.name == clip_module.__name__]
    assert lines == [f"Video file: {logged}. Showing CAM LOST."]


def test_a_missing_clip_is_cam_lost_and_recovers_when_it_appears(clip_file):
    async def scenario(camera):
        await asyncio.sleep(0.3)
        assert camera.link == "LOST"
        write_clip(clip_file)
        await until(lambda: camera.link == "OK")

    assert run(scenario) == ["Camera lost", "Camera connected"]


def test_frames_are_scaled_to_1080p_and_zoom_crops_them(clip_file):
    write_clip(clip_file, size=(160, 90))
    zoom = DigitalZoom((1.0, 2.0), 0.15)

    async def scenario(camera):
        frames = camera.frames()
        shape = cv2.imdecode(np.frombuffer(await anext(frames), np.uint8), 1).shape
        assert shape == (1080, 1920, 3)
        zoom.set_ads(True)
        await asyncio.sleep(0.3)
        assert cv2.imdecode(np.frombuffer(await anext(frames), np.uint8), 1).shape == shape
        assert camera._overview is not None  # the overview inset works on clips too

    async def main_() -> None:
        camera = Camera(on_event=lambda _: None, zoom=zoom)
        camera.start()
        try:
            await scenario(camera)
        finally:
            await camera.stop()

    asyncio.run(main_())


def test_the_clip_path_never_leaves_the_backend(clip_file, caplog, capfd):
    write_clip(clip_file)
    main.zoom.set_ads(False)
    with caplog.at_level(logging.DEBUG), TestClient(app) as client:
        with client.websocket_connect("/ws", headers={"origin": ORIGIN}) as ws:
            messages = [ws.receive_text() for _ in range(25)]
        clip_file.unlink()  # a missing file is logged too
        time.sleep(0.5)
    states = [ConsoleState.model_validate_json(m) for m in messages if '"state"' in m]
    assert states[-1].links.cam == "OK"
    assert states[-1].cam.name == "Clip"
    assert states[-1].cam.hfov == config.CAMERA_HFOV_DEG
    assert states[-1].zoom.lens == config.CAMERA_LENS_BASE
    assert any("Camera connected" in m for m in messages)
    out, err = capfd.readouterr()
    for text in [*messages, caplog.text, out, err]:
        assert SECRET not in text
        assert str(clip_file.parent) not in text
