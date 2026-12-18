"""Rail: the six tabs."""

import pygame

from console import layout, theme, widgets
from console.state import ConsoleState


def draw(surface: pygame.Surface, state: ConsoleState) -> None:
    rail = layout.RAIL
    pygame.draw.rect(surface, theme.SURFACE, rail)
    pygame.draw.line(
        surface, theme.BORDER, (rail.right - 1, rail.top), (rail.right - 1, rail.bottom - 1)
    )

    for name, rect in layout.TABS.items():
        colour = theme.TEXT_SECONDARY
        if name == state.active_tab:
            colour = theme.TEXT_BRIGHT
            widgets.draw_box(surface, rect, theme.SURFACE_RAISED, theme.ACCENT)
        elif name == state.hovered_tab:
            widgets.draw_box(surface, rect, None, theme.BORDER_STRONG)
        widgets.draw_icon(surface, name, colour, layout.tab_icon(rect))
        widgets.draw_text(
            surface, name, theme.TAB_LABEL, colour, layout.tab_label_centre(rect), "center"
        )
