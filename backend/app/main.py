"""FastAPI backend for the mission console."""

from fastapi import FastAPI

app = FastAPI(title="Mission Console")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
