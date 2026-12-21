"""Captures the camera on a background thread and shares its newest frame."""

import asyncio
import threading
import time
from collections import deque
from collections.abc import AsyncIterator, Callable

import cv2
from AVFoundation import AVCaptureDevice, AVMediaTypeMuxed, AVMediaTypeVideo
from CoreFoundation import (
    CFRunLoopRunInMode,
    kCFRunLoopDefaultMode,
    kCFRunLoopRunHandledSource,
)

from app import config
from app.video.clip import open_clip
from app.video.zoom import DigitalZoom, crop


def refresh_camera_list() -> None:
    """macOS only updates a program's camera list while its main run loop runs, which a server
    never does. Without this, a camera that was plugged back in would stay dead.
    Call from the main thread."""
    while CFRunLoopRunInMode(kCFRunLoopDefaultMode, 0, True) == kCFRunLoopRunHandledSource:
        pass


def camera_names() -> list[str]:
    """The cameras in OpenCV's index order: video and muxed devices, sorted by unique ID.
    This is how OpenCV builds its own list. It only changes in refresh_camera_list."""
    devices = [
        *AVCaptureDevice.devicesWithMediaType_(AVMediaTypeVideo),
        *AVCaptureDevice.devicesWithMediaType_(AVMediaTypeMuxed),
    ]
    return [device.localizedName() for device in sorted(devices, key=lambda d: d.uniqueID())]


def find_camera_index(names: list[str]) -> int | None:
    """The index of the first name containing CAMERA_MATCH, ignoring case. None if none does."""
    match = config.CAMERA_MATCH.casefold()
    if not match:
        return None  # An empty match would pick any camera.
    return next((i for i, name in enumerate(names) if match in name.casefold()), None)


def open_camera() -> cv2.VideoCapture | None:
    names = camera_names()
    index = find_camera_index(names)
    if index is None:
        return None
    capture = cv2.VideoCapture(index)
    # OpenCV reads the list again as it opens. If it changed, the index may be another camera.
    if not capture.isOpened() or camera_names() != names:
        capture.release()
        return None
    width, height = config.FRAME_SIZE
    capture.set(cv2.CAP_PROP_FRAME_WIDTH, width)
    capture.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
    return capture


def encode(frame) -> bytes:
    _, jpeg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, config.JPEG_QUALITY])
    return jpeg.tobytes()


def open_source():
    """The video source from config: the camera, or a clip played as if it were the camera.
    Both read like a cv2.VideoCapture. Nothing outside video/ knows which one it is."""
    return open_clip() if config.CAMERA_SOURCE == "file" else open_camera()


def source_name() -> str:
    """The only name for the source that leaves the backend (cam.name)."""
    return config.VIDEO_DISPLAY_NAME if config.CAMERA_SOURCE == "file" else config.CAMERA_DISPLAY_NAME


class Camera:
    """The video source: the camera, or a clip standing in for it (see open_source).
    The thread only captures and encodes. Everything else happens on the event loop."""

    def __init__(self, on_event: Callable[[str], None], zoom: DigitalZoom) -> None:
        self._on_event = on_event
        self._zoom = zoom

    def start(self) -> None:
        self.link = "LOST"
        self._newest: bytes | None = None
        self._overview: bytes | None = None
        self._new_overview = asyncio.Event()
        self._arrivals: deque[float] = deque()
        self._new_frame = asyncio.Event()
        self._stopping = threading.Event()
        self._loop = asyncio.get_running_loop()
        self._lost_timer = self._loop.call_later(config.CAMERA_LOST_S, self._lose)
        self._thread = threading.Thread(target=self._capture, name="camera")
        self._thread.start()

    async def stop(self) -> None:
        self._stopping.set()
        await asyncio.to_thread(self._thread.join)
        self._lost_timer.cancel()

    @property
    def fps(self) -> float:
        """Frames captured in the last second."""
        while self._arrivals and self._arrivals[0] <= time.monotonic() - 1:
            self._arrivals.popleft()
        return len(self._arrivals)

    async def frames(self) -> AsyncIterator[bytes]:
        """Yields each new frame as a JPEG, skipping any the client was too slow for."""
        sent = None
        while True:
            if self._newest is None or self._newest is sent:
                await self._new_frame.wait()
            else:
                sent = self._newest
                yield sent

    async def overview_frames(self) -> AsyncIterator[bytes]:
        """Yields each new whole-frame overview JPEG. New ones only come while zoomed in."""
        sent = None
        while True:
            if self._overview is None or self._overview is sent:
                await self._new_overview.wait()
            else:
                sent = self._overview
                yield sent

    def _capture(self) -> None:
        while not self._stopping.is_set():
            asyncio.run_coroutine_threadsafe(self._refresh(), self._loop).result()
            capture = open_source()
            if capture is not None:
                try:
                    self._read_until_lost(capture)
                finally:
                    capture.release()
            self._stopping.wait(config.CAMERA_RETRY_S)

    async def _refresh(self) -> None:
        refresh_camera_list()

    def _read_until_lost(self, capture: cv2.VideoCapture) -> None:
        last = last_overview = time.monotonic()
        while not self._stopping.is_set() and time.monotonic() - last < config.CAMERA_LOST_S:
            ok, frame = capture.read()
            if not ok:
                self._stopping.wait(0.01)
                continue
            last = time.monotonic()
            level = self._zoom.level
            if level > 1 and last - last_overview >= 1 / config.OVERVIEW_FPS:
                last_overview = last
                self._send_overview(frame)
            jpeg = encode(crop(frame, level, config.FRAME_SIZE))
            self._loop.call_soon_threadsafe(self._receive, jpeg)

    def _send_overview(self, frame) -> None:
        height, width = frame.shape[:2]
        size = (config.OVERVIEW_WIDTH, round(config.OVERVIEW_WIDTH * height / width))
        jpeg = encode(cv2.resize(frame, size, interpolation=cv2.INTER_AREA))
        self._loop.call_soon_threadsafe(self._receive_overview, jpeg)

    def _receive_overview(self, jpeg: bytes) -> None:
        self._overview = jpeg
        self._new_overview.set()
        self._new_overview = asyncio.Event()

    def _receive(self, jpeg: bytes) -> None:
        self._newest = jpeg
        self._arrivals.append(time.monotonic())
        self._new_frame.set()
        self._new_frame = asyncio.Event()
        self._lost_timer.cancel()
        self._lost_timer = self._loop.call_later(config.CAMERA_LOST_S, self._lose)
        if self.link != "OK":
            self.link = "OK"
            self._on_event("Camera connected")

    def _lose(self) -> None:
        self.link = "LOST"
        self._newest = None
        self._overview = None
        self._on_event("Camera lost")
