"""Shared drawing: text, icons, chip, button, panel frame."""

import math
from functools import lru_cache
from typing import Literal

import pygame

from console import layout, theme
from console.state import Chip, ChipLevel

Align = Literal["left", "center", "right"]
Path = list[tuple[float, float]]


# Text


@lru_cache(maxsize=256)
def _render_text(text: str, style: theme.TextStyle, colour: tuple[int, ...]) -> pygame.Surface:
    scale = theme.SUPERSAMPLE
    font = theme.load_font(style.file, style.size * scale)
    if style.tracking:
        # pygame has no letter-spacing: place each glyph at its own advance plus the tracking.
        glyphs = []
        x = 0.0
        for char in text:
            glyphs.append((font.render(char, True, colour), round(x)))
            x += font.size(char)[0] + style.tracking * scale
        content_width = x - style.tracking * scale
    else:
        glyphs = [(font.render(text, True, colour), 0)]
        content_width = font.size(text)[0]

    # Whole pixels above and below the baseline, so the baseline stays sharp.
    ascent = math.ceil(font.get_ascent() / scale)
    descent = math.ceil(-font.get_descent() / scale)
    size = (math.ceil(content_width / scale), ascent + descent)
    large = pygame.Surface((size[0] * scale, size[1] * scale), pygame.SRCALPHA)
    large.fill((*colour[:3], 0))
    for glyph, glyph_x in glyphs:
        large.blit(glyph, (glyph_x, ascent * scale - font.get_ascent()))
    return pygame.transform.smoothscale(large, size)


def text_width(text: str, style: theme.TextStyle) -> int:
    return _render_text(text, style, tuple(theme.TEXT)).get_width()


def draw_text(
    surface: pygame.Surface,
    text: str,
    style: theme.TextStyle,
    colour: pygame.Color,
    position: layout.Point,
    align: Align = "left",
) -> None:
    """Draw one line. position is the line's vertical centre at its left, centre or right."""
    image = _render_text(text, style, tuple(colour))
    rect = image.get_rect()
    if align == "left":
        rect.midleft = position
    elif align == "center":
        rect.center = position
    else:
        rect.midright = position
    surface.blit(image, rect)


# Icons, ported from the SVG paths in console-full.reference.html (24 x 24 units)


def _arc(cx: float, cy: float, radius: float, start: float, end: float) -> Path:
    """Points along an arc. Degrees, clockwise on screen from 3 o'clock."""
    steps = 48
    angles = [math.radians(start + (end - start) * i / steps) for i in range(steps + 1)]
    return [(cx + radius * math.cos(a), cy + radius * math.sin(a)) for a in angles]


_LOWER_BULB = math.degrees(math.atan2(3, 4))

ICONS: dict[str, list[Path]] = {
    "TARGET": [
        _arc(12, 12, 9, 0, 360),
        _arc(12, 12, 3, 0, 360),
        [(12, 1), (12, 6)],
        [(12, 18), (12, 23)],
        [(1, 12), (6, 12)],
        [(18, 12), (23, 12)],
    ],
    "LIVE": [
        [
            *_arc(4, 7, 1, 180, 270),
            *_arc(15, 7, 1, 270, 360),
            *_arc(15, 17, 1, 0, 90),
            *_arc(4, 17, 1, 90, 180),
            (3, 7),
        ],
        [(16, 10), (21, 7), (21, 17), (16, 14)],
    ],
    "THERMAL": [
        [
            *_arc(12, 7, 4, 180, 360),
            *_arc(12, 16, 5, -_LOWER_BULB, 180 + _LOWER_BULB),
            (8, 7),
        ],
    ],
    "SWEEP": [_arc(12, 12, 9, 180, 360), [(12, 12), (18, 7)]],
    "RF": [[(3, 18), (7, 10), (11, 15), (15, 4), (21, 18)]],
    "AIR": [
        [
            (2, 14),
            (11, 12),
            (14, 4),
            (16, 5),
            (15, 12),
            (22, 14),
            (22, 16),
            (14, 17),
            (12, 22),
            (10, 22),
            (11, 17),
            (2, 17),
            (2, 14),
        ],
    ],
    "LOG": [[(4, 6), (20, 6)], [(4, 12), (20, 12)], [(4, 18), (14, 18)]],
}


@lru_cache(maxsize=64)
def _render_icon(name: str, size: int, colour: tuple[int, ...]) -> pygame.Surface:
    scale = size * theme.SUPERSAMPLE / theme.ICON_VIEWBOX
    half = theme.ICON_STROKE * scale / 2
    large = pygame.Surface((size * theme.SUPERSAMPLE,) * 2, pygame.SRCALPHA)
    large.fill((*colour[:3], 0))
    for path in ICONS[name]:
        points = [pygame.Vector2(x * scale, y * scale) for x, y in path]
        for start, end in zip(points, points[1:], strict=False):
            if start == end:
                continue
            side = (end - start).normalize().rotate(90) * half
            corners = [start + side, end + side, end - side, start - side]
            pygame.draw.polygon(large, colour, corners)
        for joint in points[1:-1]:
            pygame.draw.circle(large, colour, joint, half)
    return pygame.transform.smoothscale(large, (size, size))


def draw_icon(surface: pygame.Surface, name: str, colour: pygame.Color, rect: pygame.Rect) -> None:
    surface.blit(_render_icon(name, rect.width, tuple(colour)), rect)


# Boxes


@lru_cache(maxsize=64)
def _render_corners(
    fill: tuple[int, ...] | None, border: tuple[int, ...], radius: int
) -> pygame.Surface:
    """A box just big enough to hold four antialiased corners."""
    scale = theme.SUPERSAMPLE
    size = 2 * radius
    large = pygame.Surface((size * scale, size * scale), pygame.SRCALPHA)
    large.fill((*border[:3], 0))
    area = large.get_rect()
    if fill is not None:
        pygame.draw.rect(large, fill, area, border_radius=radius * scale)
    pygame.draw.rect(large, border, area, theme.BORDER_WIDTH * scale, border_radius=radius * scale)
    return pygame.transform.smoothscale(large, (size, size))


def draw_box(
    surface: pygame.Surface,
    rect: pygame.Rect,
    fill: pygame.Color | None,
    border: pygame.Color,
    radius: int = theme.RADIUS,
) -> None:
    """Filled or hollow box with a border and rounded corners."""
    across = rect.inflate(-2 * radius, 0)
    down = rect.inflate(0, -2 * radius)
    if fill is not None:
        surface.fill(fill, across)
        surface.fill(fill, down)
    line = theme.BORDER_WIDTH
    surface.fill(border, (across.left, rect.top, across.width, line))
    surface.fill(border, (across.left, rect.bottom - line, across.width, line))
    surface.fill(border, (rect.left, down.top, line, down.height))
    surface.fill(border, (rect.right - line, down.top, line, down.height))

    corners = _render_corners(None if fill is None else tuple(fill), tuple(border), radius)
    for x, source_x in ((rect.left, 0), (rect.right - radius, radius)):
        for y, source_y in ((rect.top, 0), (rect.bottom - radius, radius)):
            surface.blit(corners, (x, y), (source_x, source_y, radius, radius))


def draw_chip(surface: pygame.Surface, rect: pygame.Rect, chip: Chip) -> None:
    colour = theme.TEXT_MUTED if chip.level is ChipLevel.OFF else theme.TEXT_SECONDARY
    draw_box(surface, rect, None, theme.BORDER_STRONG, theme.CHIP_RADIUS)
    draw_text(surface, chip.text, theme.MONO_11, colour, rect.center, "center")


def draw_button(
    surface: pygame.Surface, rect: pygame.Rect, label: str, primary: bool, hovered: bool
) -> None:
    if primary:
        fill, border, ink = theme.ACCENT, theme.ACCENT, theme.ACCENT_INK
    else:
        fill, border, ink = theme.SURFACE_RAISED, theme.BORDER_STRONG, theme.TEXT
    draw_box(surface, rect, fill, theme.TEXT_BRIGHT if hovered else border)
    draw_text(surface, label, theme.BUTTON, ink, rect.center, "center")


def draw_empty_panel(
    surface: pygame.Surface, rect: pygame.Rect, title: str, lines: tuple[str, str]
) -> None:
    """Panel frame with its header and the two-line empty state."""
    draw_box(surface, rect, theme.SURFACE, theme.BORDER)
    draw_text(surface, title, theme.PANEL_TITLE, theme.TEXT, layout.panel_title_left(rect))
    for line, centre in zip(lines, layout.empty_state_centres(rect), strict=True):
        draw_text(surface, line, theme.MONO_11, theme.TEXT_MUTED, centre, "center")
