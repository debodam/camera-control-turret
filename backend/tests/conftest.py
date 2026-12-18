import threading
import time

import numpy as np
import pytest

from app import config
from app.video import capture

REAL_OPEN_CAMERA = capture.open_camera


class FakeCamera:
    """Stands in for the real camera in every test. Starts unplugged."""

    def __init__(self) -> None:
        self.plugged_in = False
        self.opened = 0
        self.released = 0
        self.frames_read = 0
        self.refreshed_on: list[str] = []

    def refresh(self) -> None:
        self.refreshed_on.append(threading.current_thread().name)

    def open(self) -> "FakeCamera | None":
        if not self.plugged_in:
            return None
        self.opened += 1
        return self

    def read(self) -> tuple[bool, np.ndarray | None]:
        time.sleep(0.01)
        if not self.plugged_in:
            return False, None
        self.frames_read += 1
        return True, np.full((16, 16, 3), self.frames_read % 256, np.uint8)

    def release(self) -> None:
        self.released += 1


@pytest.fixture
def real_open_camera():
    return REAL_OPEN_CAMERA


@pytest.fixture(autouse=True)
def fake_camera(monkeypatch) -> FakeCamera:
    fake = FakeCamera()
    monkeypatch.setattr(capture, "refresh_camera_list", fake.refresh)
    monkeypatch.setattr(capture, "open_camera", fake.open)
    monkeypatch.setattr(config, "CAMERA_RETRY_S", 0.05)
    monkeypatch.setattr(config, "CAMERA_LOST_S", 0.2)
    return fake
