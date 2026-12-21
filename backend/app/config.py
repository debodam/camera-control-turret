"""Every tunable number."""

import os
from pathlib import Path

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

# Test clips (V1, V2): recorded footage played in place of the camera, looping, at real-time
# speed. The operator picks one from the console (V2): only names /api/clips lists, which are
# the .mov and .mp4 files directly inside CLIPS_DIR. Git ignores the folder: footage of people
# is never committed. A clip's path and file name are never logged or sent.
CLIPS_DIR = Path(__file__).parent.parent / "clips"
CLIP_SUFFIXES = (".mov", ".mp4")

# Every start opens the live camera. Developer shortcut only: start on a clip instead with
#   CAMERA_SOURCE=file VIDEO_FILE=clips/test1.mov ./dev.sh
# A relative VIDEO_FILE is relative to backend/.
CAMERA_SOURCE = os.environ.get("CAMERA_SOURCE", "camera")
VIDEO_FILE = Path(__file__).parent.parent / os.environ.get("VIDEO_FILE", "clips/test1.mov")
# The only name the console sees for a clip (cam.name). A clip uses the camera's HFOV and
# lens base below: clips are shot on the same lens.
VIDEO_DISPLAY_NAME = "Clip"
# Horizontal field of view in degrees, sent as cam.hfov for the reticle's degree marks.
# ESTIMATE, measure after Jan 11 (tools/measure_hfov.md). This is the iPhone's 0.5x
# ultra-wide lens (set in the macOS Video menu), about 13 mm full-frame equivalent:
# 2 x atan(36 / 26) = 108.3 degrees.
CAMERA_HFOV_DEG = 108.0
# The lens's own level, so the console shows lens-equivalent levels (lens x digital level):
# 0.5 for the iPhone's ultra-wide. CAMERA_HFOV_DEG belongs to this lens.
CAMERA_LENS_BASE = 0.5
# Digital zoom levels (1 = the whole frame), shown as 0.5x, 1x, 2x on the ultra-wide.
# 4x shows about 480 x 270 real pixels of the 1080p frame, so it looks soft.
CAMERA_ZOOM_PRESETS = (1.0, 2.0, 4.0)
ZOOM_TRANSITION_S = 0.15
# The overview inset's whole-frame stream, only encoded while zoomed in.
OVERVIEW_WIDTH = 320
OVERVIEW_FPS = 10
FRAME_SIZE = (1920, 1080)
JPEG_QUALITY = 80

# Seconds
CAMERA_RETRY_S = 2.0
CAMERA_LOST_S = 2.0

# Degrees
PAN_LIMITS = (-20.0, 20.0)
TILT_LIMITS = (-11.0, 11.0)
