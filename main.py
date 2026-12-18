"""Mission Console entry point: one window, one main loop."""

from datetime import UTC, datetime

import pygame

from console import config, layout, theme
from console.panels import (
    airspace,
    controls_row,
    eventlog,
    feed,
    panorama,
    rail,
    rf,
    topbar,
    tracks,
)
from console.state import ConsoleState

PANELS = (topbar, rail, feed, controls_row, panorama, tracks, rf, airspace, eventlog)


def _hit(rects: dict[str, pygame.Rect], position: tuple[int, int]) -> str | None:
    for name, rect in rects.items():
        if rect.collidepoint(position):
            return name
    return None


def handle_event(state: ConsoleState, event: pygame.event.Event) -> bool:
    """Apply one event to the state. Returns False when the app should quit."""
    if event.type == pygame.QUIT:
        return False
    if event.type == pygame.KEYDOWN and event.key in (pygame.K_q, pygame.K_ESCAPE):
        return False
    if event.type == pygame.MOUSEMOTION:
        state.hovered_tab = _hit(layout.TABS, event.pos)
        state.hovered_button = _hit(layout.BUTTONS, event.pos)
    elif event.type == pygame.WINDOWLEAVE:
        state.hovered_tab = None
        state.hovered_button = None
    elif event.type == pygame.MOUSEBUTTONDOWN and event.button == pygame.BUTTON_LEFT:
        state.active_tab = _hit(layout.TABS, event.pos) or state.active_tab
    return True


def draw(surface: pygame.Surface, state: ConsoleState) -> None:
    surface.fill(theme.BG)
    for panel in PANELS:
        panel.draw(surface, state)


def main() -> None:
    pygame.init()
    pygame.display.set_caption("Mission Console")
    screen = pygame.display.set_mode(layout.WINDOW_SIZE)
    clock = pygame.time.Clock()
    state = ConsoleState()
    running = True
    while running:
        for event in pygame.event.get():
            running = handle_event(state, event) and running
        state.now = datetime.now(UTC)
        draw(screen, state)
        pygame.display.flip()
        clock.tick(config.TARGET_FPS)
    pygame.quit()


if __name__ == "__main__":
    main()
