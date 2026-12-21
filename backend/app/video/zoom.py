"""Digital zoom: crops the centre of each frame and scales it back up before encoding.

Levels here are digital levels (1 = the whole frame). The console shows them as
lens-equivalent levels: CAMERA_LENS_BASE x digital level.
"""

import math
import threading
import time
from collections.abc import Callable, Sequence

import cv2
import numpy as np


def effective_hfov(hfov_deg: float, level: float) -> float:
    """The field of view after digital zoom, on the pinhole model: a crop to 1 / level of the
    width keeps tan(HFOV / 2) / level, not HFOV / level."""
    if level == 1:
        return hfov_deg
    return math.degrees(2 * math.atan(math.tan(math.radians(hfov_deg) / 2) / level))


def ease_out(progress: float) -> float:
    """Cubic ease-out: fast at first, settling at the end."""
    return 1 - (1 - progress) ** 3


def crop(frame: np.ndarray, level: float, size: tuple[int, int]) -> np.ndarray:
    """The centre 1 / level of the frame, scaled to `size` (width, height)."""
    if level <= 1:
        return frame
    height, width = frame.shape[:2]
    crop_w, crop_h = round(width / level), round(height / level)
    left, top = (width - crop_w) // 2, (height - crop_h) // 2
    centre = frame[top : top + crop_h, left : left + crop_w]
    return cv2.resize(centre, size, interpolation=cv2.INTER_LINEAR)


class DigitalZoom:
    """Changed from the event loop, read from the camera thread."""

    kind = "DIGITAL"

    def __init__(
        self,
        presets: Sequence[float],
        transition_s: float,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.presets = tuple(sorted(presets))
        self._transition_s = transition_s
        self._clock = clock
        self._lock = threading.Lock()
        self.base = self.presets[0]
        self.ads = False
        self._from = self._to = self.base
        self._started = -math.inf

    @property
    def max(self) -> float:
        return self.presets[-1]

    @property
    def target(self) -> float:
        """With ADS held, the next preset above the base. At the top preset, the base."""
        if self.ads:
            return next((p for p in self.presets if p > self.base), self.base)
        return self.base

    @property
    def level(self) -> float:
        """The current level, animating towards the target."""
        with self._lock:
            progress = (self._clock() - self._started) / self._transition_s
            if progress >= 1:
                return self._to
            return self._from + (self._to - self._from) * ease_out(max(progress, 0))

    def set_base(self, level: float) -> None:
        """The `zoom` command. Clamped to the presets' range."""
        self.base = min(max(level, self.presets[0]), self.max)
        self._retarget()

    def step(self, direction: int) -> None:
        """The `zoom_step` command: one preset up (1) or down (-1), stopping at the ends."""
        index = min(range(len(self.presets)), key=lambda i: abs(self.presets[i] - self.base))
        index = min(max(index + (1 if direction > 0 else -1), 0), len(self.presets) - 1)
        self.base = self.presets[index]
        self._retarget()

    def set_ads(self, on: bool) -> None:
        self.ads = on
        self._retarget()

    def _retarget(self) -> None:
        target = self.target
        if target == self._to:
            return
        current = self.level
        with self._lock:
            self._from, self._to, self._started = current, target, self._clock()
