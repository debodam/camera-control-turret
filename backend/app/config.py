"""Every tunable number."""

import os

# Only this computer can reach the backend.
HOST = "127.0.0.1"
PORT = int(os.environ.get("BACKEND_PORT", "8000"))

STATE_RATE_HZ = 15

# Pages allowed to connect: the Vite dev server and the built console (vite preview).
ALLOWED_ORIGINS = frozenset(
    {
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    }
)

# Degrees
PAN_LIMITS = (-20.0, 20.0)
TILT_LIMITS = (-11.0, 11.0)
