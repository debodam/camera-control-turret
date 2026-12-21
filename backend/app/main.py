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
from starlette.requests import HTTPConnection

from app import config
from app.state import Cam, ConsoleState, Event, EventChannel, Links
from app.video.capture import Camera

events = EventChannel()
camera = Camera(on_event=lambda text: events.publish(Event(kind="CAM", text=text)))


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    camera.start()
    yield
    await camera.stop()


app = FastAPI(title="Mission Console", lifespan=lifespan)


def require_allowed_origin(connection: HTTPConnection) -> None:
    """Refuse pages that aren't the console, and anything that doesn't say where it's from."""
    if connection.headers.get("origin") in config.ALLOWED_ORIGINS:
        return
    if connection.scope["type"] == "websocket":
        raise WebSocketException(status.WS_1008_POLICY_VIOLATION)
    raise HTTPException(status.HTTP_403_FORBIDDEN)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def console_state() -> ConsoleState:
    return ConsoleState(
        links=Links(cam=camera.link),
        cam=Cam(fps=camera.fps, name=config.CAMERA_DISPLAY_NAME, hfov=config.CAMERA_HFOV_DEG),
    )


async def send_states(websocket: WebSocket) -> None:
    while True:
        await websocket.send_text(console_state().model_dump_json())
        await asyncio.sleep(1 / config.STATE_RATE_HZ)


async def send_events(websocket: WebSocket, queue: asyncio.Queue[Event]) -> None:
    while True:
        event = await queue.get()
        await websocket.send_text(event.model_dump_json())


async def ignore_commands(websocket: WebSocket) -> None:
    """Commands do nothing until there is a turret. Reading them also notices a disconnect."""
    while (await websocket.receive())["type"] != "websocket.disconnect":
        pass


@app.websocket("/ws", dependencies=[Depends(require_allowed_origin)])
async def console_link(websocket: WebSocket) -> None:
    await websocket.accept()
    with events.subscribe() as queue:
        try:
            async with anyio.create_task_group() as tasks:
                tasks.start_soon(send_states, websocket)
                tasks.start_soon(send_events, websocket, queue)
                await ignore_commands(websocket)
                tasks.cancel_scope.cancel()
        except* WebSocketDisconnect:
            pass  # The console went away while a message was being sent.


async def mjpeg() -> AsyncIterator[bytes]:
    """The boundary follows each frame directly, so the browser shows it without waiting."""
    yield b"--frame\r\n"
    async for jpeg in camera.frames():
        yield b"Content-Type: image/jpeg\r\nContent-Length: %d\r\n\r\n" % len(jpeg)
        yield jpeg + b"\r\n--frame\r\n"


@app.get("/video.mjpg", dependencies=[Depends(require_allowed_origin)])
async def video(origin: Annotated[str, Header()]) -> StreamingResponse:
    return StreamingResponse(
        mjpeg(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Access-Control-Allow-Origin": origin,
            "Vary": "Origin",
            "Cache-Control": "no-store",
        },
    )
