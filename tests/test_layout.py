from itertools import combinations

import pytest
from pygame import Rect

from console import layout, theme, widgets

# Copied from the table in docs/design/DESIGN.md section 3.
DESIGN_TABLE = {
    "top_bar": (0, 0, 1440, 56),
    "rail": (0, 56, 72, 764),
    "feed": (84, 68, 972, 547),
    "control_row": (84, 623, 972, 44),
    "panorama": (84, 679, 972, 129),
    "tracks": (1068, 68, 360, 200),
    "rf": (1068, 280, 360, 170),
    "airspace": (1068, 462, 360, 190),
    "event_log": (1068, 664, 360, 144),
}


def test_window_size():
    assert layout.WINDOW_SIZE == (1440, 820)


def test_regions_match_design_table():
    assert {name: tuple(rect) for name, rect in layout.REGIONS.items()} == DESIGN_TABLE


@pytest.mark.parametrize("pair", list(combinations(layout.REGIONS, 2)), ids="-".join)
def test_regions_do_not_overlap(pair):
    first, second = (layout.REGIONS[name] for name in pair)
    assert not first.colliderect(second)


def test_regions_fit_the_window():
    window = Rect((0, 0), layout.WINDOW_SIZE)
    assert all(window.contains(rect) for rect in layout.REGIONS.values())


def test_tabs_are_design_size_and_inside_the_rail():
    assert list(layout.TABS) == ["LIVE", "THERMAL", "SWEEP", "RF", "AIR", "LOG"]
    for rect in layout.TABS.values():
        assert rect.size == (56, 52)
        assert layout.RAIL.contains(rect)


def test_buttons_fit_their_labels(screen):
    assert list(layout.BUTTONS) == ["Start sweep", "Recentre", "Record", "Snapshot"]
    for label, rect in layout.BUTTONS.items():
        assert layout.CONTROL_ROW.contains(rect)
        assert rect.width >= widgets.text_width(label, theme.BUTTON) + 2 * 16
