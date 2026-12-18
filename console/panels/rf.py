"""RF waterfall panel. No source yet, so it draws its empty state."""

import pygame

from console import layout, widgets
from console.state import ConsoleState


def draw(surface: pygame.Surface, state: ConsoleState) -> None:
    widgets.draw_empty_panel(
        surface, layout.RF, "RF / WATERFALL", ("NO SOURCE", "RTL-SDR not connected")
    )
