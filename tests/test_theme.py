import re
from pathlib import Path

import pygame
import pytest

from console import theme, widgets
from console.state import ConsoleState
from main import draw

ROOT = Path(__file__).resolve().parent.parent


@pytest.mark.parametrize("file", theme.FONT_FILES)
def test_font_files_are_bundled(screen, file):
    assert (ROOT / "assets" / "fonts" / file).is_file()
    assert theme.load_font(file, 12).size("A")[0] > 0


def test_font_licences_are_bundled():
    for name in ("Inter-OFL.txt", "JetBrainsMono-OFL.txt"):
        assert "SIL Open Font License" in (ROOT / "assets" / "fonts" / name).read_text()


def test_drawing_never_uses_a_system_font(screen, monkeypatch):
    opened = []
    real_font = pygame.font.Font

    def spy_font(path=None, size=20):
        opened.append(path)
        return real_font(path, size)

    def no_system_font(*args, **kwargs):
        raise AssertionError("system font used")

    monkeypatch.setattr(pygame.font, "Font", spy_font)
    monkeypatch.setattr(pygame.font, "SysFont", no_system_font)
    theme.load_font.cache_clear()
    widgets._render_text.cache_clear()

    draw(screen, ConsoleState())

    assert opened
    for path in opened:
        assert path is not None, "pygame's default font used"
        assert Path(path).parent == ROOT / "assets" / "fonts"


def test_no_hex_colours_outside_theme():
    sources = [ROOT / "main.py", *(ROOT / "console").rglob("*.py")]
    hex_colour = re.compile(r"#[0-9a-fA-F]{3,8}\b|0x[0-9a-fA-F]{6,8}\b")
    offenders = [
        f"{path.relative_to(ROOT)}: {match}"
        for path in sources
        if path.name != "theme.py"
        for match in hex_colour.findall(path.read_text())
    ]
    assert offenders == []
