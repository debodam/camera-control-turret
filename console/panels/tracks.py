"""Tracks panel. No source yet, so it draws its empty state."""

import pygame

from console import layout, theme, widgets
from console.state import ConsoleState


def draw(surface: pygame.Surface, state: ConsoleState) -> None:
    widgets.draw_empty_panel(
        surface, layout.TRACKS, "TRACKS", ("NO SOURCE", "Camera not connected")
    )
    pygame.draw.rect(surface, theme.BORDER, layout.panel_divider(layout.TRACKS))
