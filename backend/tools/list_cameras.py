"""Lists the cameras OpenCV can open, to find the index for app/config.py.

Run from backend/: .venv/bin/python tools/list_cameras.py
"""

import cv2

MAX_INDEX = 10


def size(camera: cv2.VideoCapture) -> str:
    width = camera.get(cv2.CAP_PROP_FRAME_WIDTH)
    height = camera.get(cv2.CAP_PROP_FRAME_HEIGHT)
    return f"{width:.0f} x {height:.0f} at {camera.get(cv2.CAP_PROP_FPS):.0f} FPS"


def main() -> None:
    found = False
    for index in range(MAX_INDEX):
        camera = cv2.VideoCapture(index)
        try:
            if not camera.isOpened():
                continue
            found = True
            default = size(camera)
            camera.set(cv2.CAP_PROP_FRAME_WIDTH, 1920)
            camera.set(cv2.CAP_PROP_FRAME_HEIGHT, 1080)
            print(f"{index}: default {default}, asked for 1920 x 1080 and got {size(camera)}")
        finally:
            camera.release()
    if not found:
        print("No cameras found.")


if __name__ == "__main__":
    main()
