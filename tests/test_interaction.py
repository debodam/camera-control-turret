import pygame
import pytest

from console import layout, theme
from console.state import Chip, ChipLevel, ConsoleState
from main import draw, handle_event


def move_to(state, position):
    event = pygame.event.Event(pygame.MOUSEMOTION, pos=position, rel=(0, 0), buttons=(0, 0, 0))
    assert handle_event(state, event)


def click(state, position, button=pygame.BUTTON_LEFT):
    event = pygame.event.Event(pygame.MOUSEBUTTONDOWN, pos=position, button=button)
    assert handle_event(state, event)


def tabs_drawn_active(screen, state):
    """Tabs whose left border is drawn in ACCENT."""
    draw(screen, state)
    return [n for n, r in layout.TABS.items() if screen.get_at(r.midleft) == theme.ACCENT]


@pytest.mark.parametrize("name", layout.TABS)
def test_clicking_a_tab_makes_it_the_only_active_tab(screen, name):
    state = ConsoleState(active_tab="LOG" if name == "LIVE" else "LIVE")
    click(state, layout.TABS[name].center)
    assert state.active_tab == name
    assert tabs_drawn_active(screen, state) == [name]


def test_live_is_active_at_start(screen):
    assert tabs_drawn_active(screen, ConsoleState()) == ["LIVE"]


def test_clicks_elsewhere_and_other_mouse_buttons_change_nothing():
    state = ConsoleState()
    click(state, layout.FEED.center)
    for rect in layout.BUTTONS.values():
        click(state, rect.center)
    click(state, layout.TABS["RF"].center, button=pygame.BUTTON_RIGHT)
    untouched = ConsoleState(now=state.now)
    assert state == untouched


def test_chips():
    assert ConsoleState().chips == [
        Chip("CAM OFF", ChipLevel.OFF),
        Chip("TURRET OFF", ChipLevel.OFF),
        Chip("SDR OFF", ChipLevel.OFF),
        Chip("ADS-B OFF", ChipLevel.OFF),
        Chip("INPUT KEYBOARD", ChipLevel.NEUTRAL),
    ]


@pytest.mark.parametrize("label", layout.BUTTONS)
def test_button_hover_sets_and_clears(screen, label):
    state = ConsoleState()
    rect = layout.BUTTONS[label]
    draw(screen, state)
    plain = screen.get_at(rect.midleft)

    move_to(state, rect.center)
    assert state.hovered_button == label
    draw(screen, state)
    assert screen.get_at(rect.midleft) != plain

    move_to(state, layout.FEED.center)
    assert state.hovered_button is None
    draw(screen, state)
    assert screen.get_at(rect.midleft) == plain


def test_tab_hover_sets_and_clears():
    state = ConsoleState()
    move_to(state, layout.TABS["AIR"].center)
    assert state.hovered_tab == "AIR"
    assert state.active_tab == "LIVE"
    move_to(state, layout.FEED.center)
    assert state.hovered_tab is None


def test_mouse_leaving_the_window_clears_hover():
    state = ConsoleState(hovered_tab="AIR", hovered_button="Record")
    assert handle_event(state, pygame.event.Event(pygame.WINDOWLEAVE))
    assert state.hovered_tab is None
    assert state.hovered_button is None


@pytest.mark.parametrize(
    "event",
    [
        pygame.event.Event(pygame.KEYDOWN, key=pygame.K_q),
        pygame.event.Event(pygame.KEYDOWN, key=pygame.K_ESCAPE),
        pygame.event.Event(pygame.QUIT),
    ],
    ids=["q", "esc", "window-close"],
)
def test_quit(event):
    assert handle_event(ConsoleState(), event) is False


def test_other_keys_do_not_quit():
    assert handle_event(ConsoleState(), pygame.event.Event(pygame.KEYDOWN, key=pygame.K_w))
