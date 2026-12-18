"""FastAPI backend for the mission console."""

import asyncio

import anyio
from fastapi import (
    Depends,
    FastAPI,
    HTTPException,
    WebSocket,
    WebSocketDisconnect,
    WebSocketException,
    status,
)
from starlette.requests import HTTPConnection

from app import config
from app.state import ConsoleState, Event, EventChannel

app = FastAPI(title="Mission Console")
events = EventChannel()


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


async def send_states(websocket: WebSocket) -> None:
    while True:
        await websocket.send_text(ConsoleState().model_dump_json())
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
