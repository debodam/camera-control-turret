"""Top bar: icon, name, site line, status chips, clocks."""

import pygame

from console import layout, theme, widgets
from console.state import ConsoleState


def draw(surface: pygame.Surface, state: ConsoleState) -> None:
    bar = layout.TOP_BAR
    pygame.draw.rect(surface, theme.SURFACE, bar)
    pygame.draw.line(
        surface, theme.BORDER, (bar.left, bar.bottom - 1), (bar.right - 1, bar.bottom - 1)
    )

    widgets.draw_icon(surface, "TARGET", theme.ACCENT, layout.TOP_BAR_ICON)
    widgets.draw_text(
        surface, "MISSION CONSOLE", theme.CONSOLE_NAME, theme.TEXT, layout.CONSOLE_NAME_LEFT
    )
    widgets.draw_text(
        surface, "SITE 01 / DESK TURRET", theme.MONO_11, theme.TEXT_MUTED, layout.SITE_LINE_LEFT
    )

    widths = [widgets.text_width(chip.text, theme.MONO_11) for chip in state.chips]
    for chip, rect in zip(state.chips, layout.chip_rects(widths), strict=True):
        widgets.draw_chip(surface, rect, chip)

    utc = f"UTC {state.now:%H:%M:%S}"
    local = f"LOCAL {state.now.astimezone():%H:%M:%S}"
    widgets.draw_text(surface, local, theme.MONO_12, theme.TEXT, layout.LOCAL_CLOCK_RIGHT, "right")
    utc_right = layout.utc_clock_right(widgets.text_width(local, theme.MONO_12))
    widgets.draw_text(surface, utc, theme.MONO_12, theme.TEXT_MUTED, utc_right, "right")
