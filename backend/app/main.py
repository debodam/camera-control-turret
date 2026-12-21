"""FastAPI backend for the mission console."""

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

import anyio
from fastapi import (
    Depends,
    FastAPI,
    Header,
    HTTPException,
    WebSocket,
    WebSocketDisconnect,
    WebSocketException,
    status,
)
from fastapi.responses import StreamingResponse
from pydantic import TypeAdapter, ValidationError
from starlette.requests import HTTPConnection

from app import config
from app.state import (
    AdsCommand,
    Cam,
    Command,
    ConsoleState,
    Event,
    EventChannel,
    Links,
    SourceCommand,
    Zoom,
    ZoomCommand,
    ZoomStepCommand,
)
from app.video.capture import Camera
from app.video.clip import list_clips, resolve_clip
from app.video.zoom import DigitalZoom, effective_hfov

events = EventChannel()
zoom = DigitalZoom(config.CAMERA_ZOOM_PRESETS, config.ZOOM_TRANSITION_S)
camera = Camera(on_event=lambda text: events.publish(Event(kind="CAM", text=text)), zoom=zoom)
commands: TypeAdapter[Command] = TypeAdapter(Command)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    camera.start()
    yield
    await camera.stop()


app = FastAPI(title="Mission Console", lifespan=lifespan)


def page_origin(connection: HTTPConnection) -> str | None:
    """Where the request comes from. Browsers send no Origin when a page fetches from its own
    address (the console asking Vite for /api/clips), but they always send Sec-Fetch-Site,
    which no page can fake. "same-origin" means the page is at the address it asked for."""
    origin = connection.headers.get("origin")
    if origin is None and connection.headers.get("sec-fetch-site") == "same-origin":
        return f"http://{connection.headers.get('host')}"
    return origin


def require_allowed_origin(connection: HTTPConnection) -> None:
    """Refuse pages that aren't the console, and anything that doesn't say where it's from."""
    if page_origin(connection) in config.ALLOWED_ORIGINS:
        return
    if connection.scope["type"] == "websocket":
        raise WebSocketException(status.WS_1008_POLICY_VIOLATION)
    raise HTTPException(status.HTTP_403_FORBIDDEN)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/clips", dependencies=[Depends(require_allowed_origin)])
def clips() -> dict[str, list[str]]:
    """The test clips the operator can pick (V2): file names only."""
    return {"clips": list_clips()}


def zoom_state() -> Zoom:
    level = zoom.level
    return Zoom(
        level=level,
        target=zoom.target,
        base=zoom.base,
        max=zoom.max,
        ads=zoom.ads,
        kind=zoom.kind,
        presets=list(zoom.presets),
        lens=config.CAMERA_LENS_BASE,
        hfov=effective_hfov(config.CAMERA_HFOV_DEG, level),
    )


def console_state() -> ConsoleState:
    return ConsoleState(
        links=Links(cam=camera.link),
        cam=Cam(
            fps=camera.fps, name=camera.name, hfov=config.CAMERA_HFOV_DEG, source=camera.source
        ),
        zoom=zoom_state(),
    )


async def send_states(websocket: WebSocket) -> None:
    while True:
        await websocket.send_text(console_state().model_dump_json())
        await asyncio.sleep(1 / config.STATE_RATE_HZ)


async def send_events(websocket: WebSocket, queue: asyncio.Queue[Event]) -> None:
    while True:
        event = await queue.get()
        await websocket.send_text(event.model_dump_json())


def handle(command: Command) -> None:
    """Only zoom and source commands do anything until there is a turret."""
    match command:
        case ZoomCommand(level=level):
            zoom.set_base(level)
        case ZoomStepCommand(dir=direction):
            zoom.step(direction)
        case AdsCommand(on=on):
            zoom.set_ads(on)
        case SourceCommand(mode="camera"):
            camera.switch(None)
        case SourceCommand(mode="clip", clip=name):
            clip = resolve_clip(name or "")
            if clip is not None:
                camera.switch(clip)


async def handle_commands(websocket: WebSocket) -> None:
    """Reading commands also notices a disconnect. A message that isn't a command is ignored."""
    while (message := await websocket.receive())["type"] != "websocket.disconnect":
        try:
            handle(commands.validate_json(message.get("text") or ""))
        except ValidationError:
            pass


@app.websocket("/ws", dependencies=[Depends(require_allowed_origin)])
async def console_link(websocket: WebSocket) -> None:
    await websocket.accept()
    with events.subscribe() as queue:
        try:
            async with anyio.create_task_group() as tasks:
                tasks.start_soon(send_states, websocket)
                tasks.start_soon(send_events, websocket, queue)
                await handle_commands(websocket)
                tasks.cancel_scope.cancel()
        except* WebSocketDisconnect:
            pass  # The console went away while a message was being sent.


async def mjpeg(frames: AsyncIterator[bytes]) -> AsyncIterator[bytes]:
    """The boundary follows each frame directly, so the browser shows it without waiting."""
    yield b"--frame\r\n"
    async for jpeg in frames:
        yield b"Content-Type: image/jpeg\r\nContent-Length: %d\r\n\r\n" % len(jpeg)
        yield jpeg + b"\r\n--frame\r\n"


def stream(frames: AsyncIterator[bytes], origin: str) -> StreamingResponse:
    return StreamingResponse(
        mjpeg(frames),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Access-Control-Allow-Origin": origin,
            "Vary": "Origin",
            "Cache-Control": "no-store",
        },
    )


@app.get("/video.mjpg", dependencies=[Depends(require_allowed_origin)])
async def video(origin: Annotated[str, Header()]) -> StreamingResponse:
    """The camera, zoomed."""
    return stream(camera.frames(), origin)


@app.get("/overview.mjpg", dependencies=[Depends(require_allowed_origin)])
async def overview(origin: Annotated[str, Header()]) -> StreamingResponse:
    """The whole frame, small, for the overview inset while zoomed in."""
    return stream(camera.overview_frames(), origin)
