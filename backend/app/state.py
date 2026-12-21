"""The messages sent over /ws, and the channel that carries events to each console.

The shapes are the "Message contract" in docs/BUILD_SPEC.md.
"""

import asyncio
import time
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from app import config

Range = tuple[float, float]


class Links(BaseModel):
    backend: str = "OK"
    cam: str = "OFF"
    turret: str = "OFF"
    sdr: str = "OFF"
    adsb: str = "OFF"
    input: str = "KEYBOARD"


class Cam(BaseModel):
    fps: float = 0.0
    name: str | None = None
    hfov: float | None = None
    # A test clip is playing instead of the camera (V2). Its file name is never sent.
    source: Literal["camera", "clip"] = "camera"


class Zoom(BaseModel):
    """Magnification (Step 6b). Levels are digital: 1 is the whole frame."""

    level: float = 1.0
    target: float = 1.0
    base: float = 1.0
    max: float = 4.0
    ads: bool = False
    kind: Literal["DIGITAL", "CAMERA"] = "DIGITAL"
    presets: list[float] = [1.0]
    lens: float = 1.0
    hfov: float | None = None


class Limits(BaseModel):
    pan: Range = config.PAN_LIMITS
    tilt: Range = config.TILT_LIMITS


class Turret(BaseModel):
    pan: float = 0.0
    tilt: float = 0.0
    target_pan: float = 0.0
    target_tilt: float = 0.0
    slew: float = 0.0
    limits: Limits = Limits()


class ConsoleState(BaseModel):
    type: Literal["state"] = "state"
    t: float = Field(default_factory=time.time)
    links: Links = Links()
    cam: Cam = Cam()
    zoom: Zoom = Zoom()
    turret: Turret = Turret()
    latency_ms: float | None = None
    mode: Literal["DAY", "NIGHT"] = "DAY"
    recording: bool = False


class Event(BaseModel):
    type: Literal["event"] = "event"
    t: float = Field(default_factory=time.time)
    kind: str
    text: str


class RateCommand(BaseModel):
    type: Literal["rate"]
    pan: float
    tilt: float


class GotoCommand(BaseModel):
    type: Literal["goto"]
    pan: float
    tilt: float


class RecenterCommand(BaseModel):
    type: Literal["recenter"]


class RecordCommand(BaseModel):
    type: Literal["record"]
    on: bool


class ZoomCommand(BaseModel):
    type: Literal["zoom"]
    level: float


class ZoomStepCommand(BaseModel):
    type: Literal["zoom_step"]
    dir: Literal[1, -1]


class AdsCommand(BaseModel):
    type: Literal["ads"]
    on: bool


class SourceCommand(BaseModel):
    """Live camera, or a test clip by a name from /api/clips (V2)."""

    type: Literal["source"]
    mode: Literal["camera", "clip"]
    clip: str | None = None


Command = Annotated[
    RateCommand
    | GotoCommand
    | RecenterCommand
    | RecordCommand
    | ZoomCommand
    | ZoomStepCommand
    | AdsCommand
    | SourceCommand,
    Field(discriminator="type"),
]


class EventChannel:
    """Delivers each published event to every connected console."""

    def __init__(self) -> None:
        self._queues: set[asyncio.Queue[Event]] = set()

    def publish(self, event: Event) -> None:
        """Call from the event loop's thread."""
        for queue in self._queues:
            queue.put_nowait(event)

    @contextmanager
    def subscribe(self) -> Iterator[asyncio.Queue[Event]]:
        queue: asyncio.Queue[Event] = asyncio.Queue()
        self._queues.add(queue)
        try:
            yield queue
        finally:
            self._queues.discard(queue)
