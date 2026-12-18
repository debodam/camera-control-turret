import os

os.environ["SDL_VIDEODRIVER"] = "dummy"

import pygame
import pytest

from console import layout


@pytest.fixture(scope="session")
def screen():
    pygame.init()
    yield pygame.display.set_mode(layout.WINDOW_SIZE)
    pygame.quit()
