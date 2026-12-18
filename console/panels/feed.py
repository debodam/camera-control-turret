"""Feed region. No video yet, so it always shows NO SIGNAL."""

import pygame

from console import layout, theme, widgets
from console.state import ConsoleState


def draw(surface: pygame.Surface, state: ConsoleState) -> None:
    widgets.draw_box(surface, layout.FEED, theme.FEED_BG, theme.BORDER)
    widgets.draw_text(
        surface, "NO SIGNAL", theme.MONO_12, theme.TEXT_MUTED, layout.FEED.center, "center"
    )
