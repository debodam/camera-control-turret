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

# The camera opened is the first whose device name contains CAMERA_MATCH, ignoring case:
# "iPhone" for the iPhone (Continuity Camera), "OsmoPocket3" for the Pocket 3.
# No match means no camera. Another camera is never used instead.
# List the names with tools/list_cameras.py.
CAMERA_MATCH = "iPhone"
# Device names can contain the owner's name, so they never leave the backend.
# This is the only camera name the console sees (cam.name).
CAMERA_DISPLAY_NAME = "iPhone"
# Horizontal field of view in degrees, sent as cam.hfov for the reticle's degree marks.
# ESTIMATE, measure after Jan 11 (tools/measure_hfov.md). This is the iPhone's 0.5x
# ultra-wide lens (set in the macOS Video menu), about 13 mm full-frame equivalent:
# 2 x atan(36 / 26) = 108.3 degrees.
CAMERA_HFOV_DEG = 108.0
FRAME_SIZE = (1920, 1080)
JPEG_QUALITY = 80

# Seconds
CAMERA_RETRY_S = 2.0
CAMERA_LOST_S = 2.0

# Degrees
PAN_LIMITS = (-20.0, 20.0)
TILT_LIMITS = (-11.0, 11.0)
