"""ConsoleState: the one object panels read from."""

from dataclasses import dataclass, field
from datetime import UTC, datetime
from enum import Enum


class ChipLevel(Enum):
    OFF = "off"
    NEUTRAL = "neutral"


@dataclass(frozen=True)
class Chip:
    text: str
    level: ChipLevel


def _initial_chips() -> list[Chip]:
    return [
        Chip("CAM OFF", ChipLevel.OFF),
        Chip("TURRET OFF", ChipLevel.OFF),
        Chip("SDR OFF", ChipLevel.OFF),
        Chip("ADS-B OFF", ChipLevel.OFF),
        Chip("INPUT KEYBOARD", ChipLevel.NEUTRAL),
    ]


@dataclass
class ConsoleState:
    chips: list[Chip] = field(default_factory=_initial_chips)
    active_tab: str = "LIVE"
    hovered_tab: str | None = None
    hovered_button: str | None = None
    now: datetime = field(default_factory=lambda: datetime.now(UTC))
