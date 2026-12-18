"""Control row: four buttons and the status line."""

import pygame

from console import layout, theme, widgets
from console.state import ConsoleState

PRIMARY_BUTTON = "Start sweep"
STATUS_LINE = "OPERATOR IN CONTROL / SWEEP IDLE / LIMITS PAN ±20 TILT ±11"


def draw(surface: pygame.Surface, state: ConsoleState) -> None:
    for label, rect in layout.BUTTONS.items():
        widgets.draw_button(
            surface,
            rect,
            label,
            primary=label == PRIMARY_BUTTON,
            hovered=label == state.hovered_button,
        )
    widgets.draw_text(
        surface, STATUS_LINE, theme.MONO_11, theme.TEXT_MUTED, layout.STATUS_LINE_RIGHT, "right"
    )
