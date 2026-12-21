import asyncio
import math
import time

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app import config, main
from app.main import app
from app.state import ConsoleState
from app.video.capture import Camera
from app.video.zoom import DigitalZoom, crop, ease_out, effective_hfov

ORIGIN = "http://localhost:5173"


@pytest.fixture(autouse=True)
def zoom_at_base():
    main.zoom.set_ads(False)
    main.zoom.set_base(1)
    yield
    main.zoom.set_ads(False)
    main.zoom.set_base(1)


def test_config_values():
    assert config.CAMERA_LENS_BASE == 0.5
    assert config.CAMERA_ZOOM_PRESETS == (1, 2, 4)
    assert config.ZOOM_TRANSITION_S == 0.15
    assert (config.OVERVIEW_WIDTH, config.OVERVIEW_FPS) == (320, 10)


@pytest.mark.parametrize(
    ("hfov", "level", "expected"),
    [(108, 1, 108.0), (108, 2, 69.1), (108, 4, 38.0), (69, 2, 37.9)],
)
def test_effective_hfov_on_the_pinhole_model(hfov, level, expected):
    assert effective_hfov(hfov, level) == pytest.approx(expected, abs=0.05)


def test_the_old_linear_formula_was_wrong_at_4x():
    assert effective_hfov(108, 4) != pytest.approx(108 / 4, abs=5)


# A frame whose blue channel is its column and green its row, divided down to fit a byte.
FRAME = np.zeros((1080, 1920, 3), np.uint8)
FRAME[..., 0] = (np.arange(1920) // 8)[None, :]
FRAME[..., 1] = (np.arange(1080) // 8)[:, None]


@pytest.mark.parametrize("level", [1, 1.37, 2, 4])
def test_crop_is_1080p_and_centred_at_every_level(level):
    out = crop(FRAME, level, (1920, 1080))
    assert out.shape == (1080, 1920, 3)
    left = (1920 - round(1920 / level)) // 2
    top = (1080 - round(1080 / level)) // 2
    assert abs(int(out[0, 0, 0]) - left // 8) <= 1
    assert abs(int(out[0, 0, 1]) - top // 8) <= 1
    assert abs(int(out[-1, -1, 0]) - (1919 - left) // 8) <= 1
    assert abs(int(out[-1, -1, 1]) - (1079 - top) // 8) <= 1
    assert abs(int(out[540, 960, 0]) - 960 // 8) <= 1


def test_level_1_returns_the_frame_untouched():
    assert crop(FRAME, 1, (1920, 1080)) is FRAME


class Clock:
    now = 0.0

    def __call__(self) -> float:
        return self.now


def zoom_with_clock() -> tuple[DigitalZoom, Clock]:
    clock = Clock()
    return DigitalZoom((1, 2, 4), 0.15, clock), clock


def test_presets_step_up_and_down_and_stop_at_the_ends():
    zoom, _ = zoom_with_clock()
    bases = []
    for direction in [1, 1, 1, -1, -1, -1, -1]:
        zoom.step(direction)
        bases.append(zoom.base)
    assert bases == [2, 4, 4, 2, 1, 1, 1]


def test_zoom_command_sets_the_base_and_0_returns_to_it():
    zoom, _ = zoom_with_clock()
    zoom.step(1)
    zoom.step(1)
    zoom.set_base(1)
    assert (zoom.base, zoom.target) == (1, 1)
    zoom.set_base(9)
    assert zoom.base == 4


@pytest.mark.parametrize(("base", "ads_target"), [(1, 2), (2, 4), (4, 4)])
def test_ads_goes_to_the_next_preset_and_back_on_release(base, ads_target):
    zoom, _ = zoom_with_clock()
    zoom.set_base(base)
    zoom.set_ads(True)
    assert zoom.target == ads_target
    zoom.set_ads(False)
    assert zoom.target == base


def test_changes_animate_over_150_ms_with_ease_out():
    zoom, clock = zoom_with_clock()
    zoom.set_ads(True)
    levels = []
    for ms in [0, 30, 75, 120, 150, 300]:
        clock.now = ms / 1000
        levels.append(zoom.level)
    assert levels[0] == 1
    assert levels[-2:] == [2, 2]
    assert levels == sorted(levels)
    assert levels[2] == pytest.approx(1 + ease_out(0.5))
    assert levels[2] > 1.5  # ease-out: more than half way at half time


def test_a_change_mid_transition_starts_from_where_it_is():
    zoom, clock = zoom_with_clock()
    zoom.set_ads(True)
    clock.now = 0.075
    mid = zoom.level
    zoom.set_ads(False)
    assert zoom.level == pytest.approx(mid)
    clock.now = 0.075 + 0.15
    assert zoom.level == 1


def run_camera(zoom: DigitalZoom, scenario) -> None:
    async def main_() -> None:
        camera = Camera(on_event=lambda _: None, zoom=zoom)
        camera.start()
        try:
            await scenario(camera)
        finally:
            await camera.stop()

    asyncio.run(main_())


def decode(jpeg: bytes) -> np.ndarray:
    return cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)


def test_zoomed_frames_are_1080p_and_the_overview_comes_only_while_zoomed(fake_camera):
    fake_camera.plugged_in = True
    zoom = DigitalZoom((1, 2), 0.15)

    async def scenario(camera):
        frames = camera.frames()
        assert decode(await anext(frames)).shape == (16, 16, 3)  # level 1: untouched
        with pytest.raises(TimeoutError):
            await asyncio.wait_for(anext(camera.overview_frames()), 0.2)

        zoom.set_ads(True)
        await asyncio.sleep(0.2)
        assert decode(await anext(frames)).shape == (1080, 1920, 3)
        overview = decode(await asyncio.wait_for(anext(camera.overview_frames()), 1))
        assert overview.shape == (320, 320, 3)  # the fake camera's frames are square

        zoom.set_ads(False)
        await asyncio.sleep(0.3)
        last = camera._overview
        await asyncio.sleep(0.3)
        assert camera._overview is last  # no longer encoded

    run_camera(zoom, scenario)


def test_overview_is_about_10_fps(fake_camera):
    fake_camera.plugged_in = True
    zoom = DigitalZoom((1, 2), 0.15)
    zoom.set_ads(True)

    async def scenario(camera):
        overviews = camera.overview_frames()
        await anext(overviews)
        start, count = time.monotonic(), 0
        while time.monotonic() - start < 1:
            await anext(overviews)
            count += 1
        assert 7 <= count <= 11

    run_camera(zoom, scenario)


@pytest.mark.parametrize("headers", [{}, {"origin": "http://evil.example"}])
def test_overview_refuses_other_origins(headers):
    with TestClient(app) as client:
        assert client.get("/overview.mjpg", headers=headers).status_code == 403


def states(ws, count: int) -> list[ConsoleState]:
    messages = [ws.receive_json() for _ in range(count)]
    return [ConsoleState.model_validate(m) for m in messages if m["type"] == "state"]


def test_zoom_commands_over_the_link():
    headers = {"origin": ORIGIN}
    with TestClient(app) as client, client.websocket_connect("/ws", headers=headers) as ws:
        zoom = states(ws, 2)[-1].zoom
        assert (zoom.presets, zoom.lens, zoom.base, zoom.max) == ([1, 2, 4], 0.5, 1, 4)
        assert zoom.hfov == pytest.approx(108)

        ws.send_json({"type": "zoom_step", "dir": 1})
        ws.send_text("not a command")
        ws.send_json({"type": "zoom_step", "dir": 7})
        ws.send_json({"type": "ads", "on": True})
        time.sleep(0.3)
        zoom = states(ws, 6)[-1].zoom
        assert (zoom.base, zoom.target, zoom.level, zoom.ads) == (2, 4, 4, True)
        assert zoom.hfov == pytest.approx(38.0, abs=0.05)

        ws.send_json({"type": "ads", "on": False})
        ws.send_json({"type": "zoom", "level": 1})
        time.sleep(0.3)
        zoom = states(ws, 6)[-1].zoom
        assert (zoom.base, zoom.level, zoom.ads) == (1, 1, False)
        assert not math.isnan(zoom.hfov)
