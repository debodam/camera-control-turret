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


class Zoom(BaseModel):
    """Magnification. Nothing changes it until Step 6b."""

    level: float = 1.0
    target: float = 1.0
    base: float = 1.0
    max: float = 4.0
    ads: bool = False
    kind: Literal["DIGITAL", "CAMERA"] = "DIGITAL"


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


Command = Annotated[
    RateCommand | GotoCommand | RecenterCommand | RecordCommand, Field(discriminator="type")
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
