"""Horizontal field of view from a wall measurement. See measure_hfov.md.

Run from backend/: .venv/bin/python tools/hfov.py <W> <D>
W is the width of wall the camera sees, D the camera's distance from the wall, in the same unit.
"""

import math
import sys


def hfov_deg(width: float, distance: float) -> float:
    return math.degrees(2 * math.atan(width / (2 * distance)))


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit("Usage: tools/hfov.py <W> <D>  (width seen on the wall, distance to the wall)")
    width, distance = float(sys.argv[1]), float(sys.argv[2])
    if width <= 0 or distance <= 0:
        sys.exit("W and D must both be greater than 0.")
    print(f"HFOV = {hfov_deg(width, distance):.1f} degrees")


if __name__ == "__main__":
    main()
