"""Every position, from docs/design/DESIGN.md section 3 (fixed 1440 x 820 window).

Sub-positions inside the top bar, rail, control row and panels follow
docs/design/console-full.reference.html. Text anchors give the vertical centre of the line.
"""

from collections.abc import Sequence

from pygame import Rect

Point = tuple[int, int]

WINDOW_SIZE = (1440, 820)

# Regions
TOP_BAR = Rect(0, 0, 1440, 56)
RAIL = Rect(0, 56, 72, 764)
FEED = Rect(84, 68, 972, 547)
CONTROL_ROW = Rect(84, 623, 972, 44)
PANORAMA = Rect(84, 679, 972, 129)
TRACKS = Rect(1068, 68, 360, 200)
RF = Rect(1068, 280, 360, 170)
AIRSPACE = Rect(1068, 462, 360, 190)
EVENT_LOG = Rect(1068, 664, 360, 144)

REGIONS = {
    "top_bar": TOP_BAR,
    "rail": RAIL,
    "feed": FEED,
    "control_row": CONTROL_ROW,
    "panorama": PANORAMA,
    "tracks": TRACKS,
    "rf": RF,
    "airspace": AIRSPACE,
    "event_log": EVENT_LOG,
}

# Top bar
TOP_BAR_ICON = Rect(16, 17, 22, 22)
CONSOLE_NAME_LEFT: Point = (48, 20)
SITE_LINE_LEFT: Point = (48, 35)
CHIPS_LEFT = 203
CHIP_TOP = 16
CHIP_HEIGHT = 24
CHIP_PADDING = 9  # 8 px padding plus the 1 px border
CHIP_GAP = 6
LOCAL_CLOCK_RIGHT: Point = (1424, 28)
CLOCK_GAP = 16


def chip_rects(text_widths: Sequence[int]) -> list[Rect]:
    """Lay chips out left to right, each sized to its text."""
    rects = []
    x = CHIPS_LEFT
    for width in text_widths:
        rect = Rect(x, CHIP_TOP, width + 2 * CHIP_PADDING, CHIP_HEIGHT)
        rects.append(rect)
        x = rect.right + CHIP_GAP
    return rects


def utc_clock_right(local_clock_width: int) -> Point:
    """The UTC clock sits to the left of the local clock."""
    right, centre_y = LOCAL_CLOCK_RIGHT
    return right - local_clock_width - CLOCK_GAP, centre_y


# Rail: 56 x 52 tabs, 4 px apart
TABS = {
    name: Rect(8, 66 + index * 56, 56, 52)
    for index, name in enumerate(("LIVE", "THERMAL", "SWEEP", "RF", "AIR", "LOG"))
}
TAB_ICON_SIZE = 18


def tab_icon(tab: Rect) -> Rect:
    return Rect(tab.centerx - TAB_ICON_SIZE // 2, tab.y + 9, TAB_ICON_SIZE, TAB_ICON_SIZE)


def tab_label_centre(tab: Rect) -> Point:
    return tab.centerx, tab.y + 37


# Control row: text width plus 16 px padding (and border) each side, 8 px apart
BUTTONS = {
    "Start sweep": Rect(84, 623, 112, 44),
    "Recentre": Rect(204, 623, 94, 44),
    "Record": Rect(306, 623, 82, 44),
    "Snapshot": Rect(396, 623, 98, 44),
}
STATUS_LINE_RIGHT: Point = CONTROL_ROW.midright

# Panels: 12 px padding
PANEL_PADDING = 12
PANEL_HEADER_HEIGHT = 40
EMPTY_LINE_PITCH = 20


def panel_title_left(panel: Rect) -> Point:
    return panel.x + PANEL_PADDING, panel.y + PANEL_HEADER_HEIGHT // 2


def panel_divider(panel: Rect) -> Rect:
    """The line under a panel header, inside the panel's border."""
    return Rect(panel.x + 1, panel.y + PANEL_HEADER_HEIGHT - 1, panel.width - 2, 1)


def empty_state_centres(panel: Rect) -> tuple[Point, Point]:
    """Centres of the two empty-state lines, centred in the body under the header."""
    top = panel.y + PANEL_HEADER_HEIGHT
    centre_y = (top + panel.bottom - PANEL_PADDING) // 2
    first = centre_y - EMPTY_LINE_PITCH // 2
    return (panel.centerx, first), (panel.centerx, first + EMPTY_LINE_PITCH)
