"""A recorded clip played as if it were the live camera: looping, at real-time speed.

It reads like a cv2.VideoCapture (read and release), so the camera thread can't tell the
difference. Problems are logged once each, and never with the file's path or name.
"""

import logging
import math
import time
from pathlib import Path

import cv2
import numpy as np

from app import config

log = logging.getLogger(__name__)
_last_problem: tuple[Path, str] | None = None


def _problem(path: Path, text: str) -> None:
    """Logs a problem once per clip, not on every 2 s retry. The path is never logged."""
    global _last_problem
    if (path, text) != _last_problem:
        log.warning("Video file: %s. Showing CAM LOST.", text)
        _last_problem = (path, text)


def list_clips() -> list[str]:
    """The names of the clips the operator can pick: .mov and .mp4 files directly inside
    CLIPS_DIR, in name order. Names only, never folders."""
    try:
        entries = list(config.CLIPS_DIR.iterdir())
    except OSError:
        return []
    return sorted(
        entry.name
        for entry in entries
        if entry.suffix.lower() in config.CLIP_SUFFIXES
        and not entry.name.startswith(".")  # macOS's hidden ._ files aren't clips
        and entry.is_file()
    )


def resolve_clip(name: str) -> Path | None:
    """The clip called `name`, only if it's one list_clips gives right now. Anything else is
    refused with one log line that never repeats the input, so the console can never make the
    backend open a path of its choosing."""
    if any(bad in name for bad in ("/", "\\", "..", "\0")) or name not in list_clips():
        log.warning("Refused a test clip command: not one of the clips in backend/clips.")
        return None
    return config.CLIPS_DIR / name


def _is_16_by_9(frame: np.ndarray) -> bool:
    height, width = frame.shape[:2]
    return math.isclose(width / height, 16 / 9, rel_tol=0.01)


class Clip:
    """Each read waits for the frame's time, so a clip never plays faster than it was shot.
    At the end it carries on from frame 0 on the same schedule, so the loop has no gap."""

    def __init__(self, capture: cv2.VideoCapture, first: np.ndarray, fps: float) -> None:
        self._capture = capture
        self._pending: np.ndarray | None = first
        self._period = 1 / fps
        self._due = time.monotonic()

    def read(self) -> tuple[bool, np.ndarray | None]:
        frame = self._pending
        self._pending = None
        if frame is None:
            ok, frame = self._capture.read()
            if not ok:  # the end: loop
                self._capture.set(cv2.CAP_PROP_POS_FRAMES, 0)
                ok, frame = self._capture.read()
                if not ok:
                    return False, None
        wait = self._due - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        # Running late (a slow disk, the loop's seek) restarts the schedule from now, so frames
        # never come out in a burst to catch up.
        self._due = max(self._due + self._period, time.monotonic())
        size = config.FRAME_SIZE
        if (frame.shape[1], frame.shape[0]) != size:
            frame = cv2.resize(frame, size, interpolation=cv2.INTER_AREA)
        return True, frame

    def release(self) -> None:
        self._capture.release()


def open_clip(path: Path) -> Clip | None:
    """The clip at `path`, or None (CAM LOST) if it's missing or can't be used."""
    global _last_problem
    if not path.is_file():
        _problem(path, "not found")
        return None
    capture = cv2.VideoCapture(str(path))
    ok, first = capture.read() if capture.isOpened() else (False, None)
    fps = capture.get(cv2.CAP_PROP_FPS)
    if not ok:
        reason = "can't be decoded"
    elif first.shape[0] > first.shape[1]:
        reason = f"portrait ({first.shape[1]} x {first.shape[0]}); it must be landscape 16:9"
    elif not _is_16_by_9(first):
        reason = f"{first.shape[1]} x {first.shape[0]} isn't 16:9"
    elif not fps > 0:
        reason = "it has no frame rate"
    else:
        _last_problem = None
        return Clip(capture, first, fps)
    capture.release()
    _problem(path, reason)
    return None
