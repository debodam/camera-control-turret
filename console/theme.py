"""Every colour, font and stroke token, from docs/design/DESIGN.md section 2.

Values DESIGN.md leaves open (letter-spacing, icon stroke, chip radius) come from
docs/design/console-full.reference.html.
"""

from dataclasses import dataclass
from functools import cache
from pathlib import Path

import pygame

# Colours
BG = pygame.Color("#0B0E11")
SURFACE = pygame.Color("#0F1317")
SURFACE_RAISED = pygame.Color("#161C22")
FEED_BG = pygame.Color("#11171C")
BORDER = pygame.Color("#232A31")
BORDER_STRONG = pygame.Color("#2F3A45")
TEXT = pygame.Color("#D8DEE4")
TEXT_BRIGHT = pygame.Color("#E6F6FD")
TEXT_MUTED = pygame.Color("#8A949E")
TEXT_SECONDARY = pygame.Color("#B7C0C8")
ACCENT = pygame.Color("#4FC3F7")
ACCENT_INK = pygame.Color("#06141B")
OK = pygame.Color("#7EE2A0")
OK_BORDER = pygame.Color("#2B5D3A")
WARN = pygame.Color("#F5A524")
WARN_TEXT = pygame.Color("#F5C26B")
WARN_BORDER = pygame.Color("#6B5320")
ERR = pygame.Color("#F06A6A")
HUD_SCRIM = pygame.Color("#0B0E11B8")  # 72% alpha
HUD_SCRIM_STRONG = pygame.Color("#0B0E11CC")  # 80% alpha

# Strokes and corners
BORDER_WIDTH = 1
RADIUS = 4
CHIP_RADIUS = 3
ICON_STROKE = 1.6  # in icon units, see ICON_VIEWBOX
ICON_VIEWBOX = 24

# Text and icons are drawn this many times larger, then scaled down. It keeps the fonts' true
# fractional widths, which pygame would otherwise round to whole pixels per glyph.
SUPERSAMPLE = 8

# Fonts
FONT_DIR = Path(__file__).resolve().parent.parent / "assets" / "fonts"
INTER_REGULAR = "Inter-Regular.ttf"
INTER_MEDIUM = "Inter-Medium.ttf"
INTER_SEMIBOLD = "Inter-SemiBold.ttf"
MONO_REGULAR = "JetBrainsMono-Regular.ttf"
MONO_MEDIUM = "JetBrainsMono-Medium.ttf"
MONO_SEMIBOLD = "JetBrainsMono-SemiBold.ttf"
FONT_FILES = (
    INTER_REGULAR,
    INTER_MEDIUM,
    INTER_SEMIBOLD,
    MONO_REGULAR,
    MONO_MEDIUM,
    MONO_SEMIBOLD,
)


@dataclass(frozen=True)
class TextStyle:
    file: str
    size: int
    tracking: float = 0.0  # extra advance after each glyph, in pixels


PANEL_TITLE = TextStyle(INTER_SEMIBOLD, 12, 0.08 * 12)
CONSOLE_NAME = TextStyle(INTER_SEMIBOLD, 13, 0.08 * 13)
BUTTON = TextStyle(INTER_MEDIUM, 14)
TAB_LABEL = TextStyle(INTER_MEDIUM, 10, 0.06 * 10)
MONO_11 = TextStyle(MONO_REGULAR, 11)
MONO_12 = TextStyle(MONO_REGULAR, 12)
KEY_VALUE = TextStyle(MONO_SEMIBOLD, 12)


@cache
def load_font(file: str, size: int) -> pygame.font.Font:
    """Load a bundled TTF. A missing file raises; there is no system font fallback."""
    return pygame.font.Font(str(FONT_DIR / file), size)
