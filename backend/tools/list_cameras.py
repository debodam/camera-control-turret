"""Lists the cameras in OpenCV's index order, to choose CAMERA_MATCH in app/config.py.

Prints each camera's full device name, which can contain the owner's name. It goes to this
terminal only: never paste it anywhere public.

Run from backend/ in Terminal (the app with camera permission):
    .venv/bin/python tools/list_cameras.py
Add --snap to save one frame from each camera in .debug/, to see which camera is which.
"""

import sys
import time
from pathlib import Path

import cv2

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import config
from app.video.capture import camera_names, find_camera_index, refresh_camera_list

MEASURE_S = 3.0
SNAP_DIR = Path(__file__).resolve().parents[2] / ".debug"


def measure(camera: cv2.VideoCapture) -> str:
    """Reads for a few seconds and reports what really arrived."""
    frames, size, start = 0, None, time.monotonic()
    while time.monotonic() - start < MEASURE_S:
        ok, frame = camera.read()
        if ok:
            frames += 1
            size = frame.shape
    if size is None:
        return "no frames"
    return f"{size[1]} x {size[0]} at {frames / MEASURE_S:.1f} FPS measured"


def main() -> None:
    snap = "--snap" in sys.argv
    refresh_camera_list()
    names = camera_names()
    chosen = find_camera_index(names)
    print(f"CAMERA_MATCH = {config.CAMERA_MATCH!r}")
    if not names:
        print("No cameras found.")
    for index, name in enumerate(names):
        camera = cv2.VideoCapture(index)
        try:
            if not camera.isOpened():
                print(f"{index}: {name}: does not open")
                continue
            reported = camera.get(cv2.CAP_PROP_FPS)
            camera.set(cv2.CAP_PROP_FRAME_WIDTH, 1920)
            camera.set(cv2.CAP_PROP_FRAME_HEIGHT, 1080)
            mark = "  <- CAMERA_MATCH picks this one" if index == chosen else ""
            print(f"{index}: {name}: {measure(camera)} (reports {reported:.0f} FPS){mark}")
            if snap:
                ok, frame = camera.read()
                if ok:
                    SNAP_DIR.mkdir(exist_ok=True)
                    cv2.imwrite(str(SNAP_DIR / f"c1_index_{index}.jpg"), cv2.resize(frame, (480, 270)))
        finally:
            camera.release()
    if names and chosen is None:
        print("No camera matches CAMERA_MATCH, so the app shows CAM LOST.")


if __name__ == "__main__":
    main()
