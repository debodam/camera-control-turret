import runpy
import subprocess
import sys
from pathlib import Path

import pytest

TOOL = Path(__file__).resolve().parents[1] / "tools" / "hfov.py"
hfov_deg = runpy.run_path(str(TOOL))["hfov_deg"]


def test_two_metres_wide_at_one_metre_is_90_degrees():
    assert hfov_deg(2, 1) == pytest.approx(90.0)


def test_the_estimate_in_config_matches_a_13_mm_lens():
    assert hfov_deg(36, 13) == pytest.approx(108.3, abs=0.05)


def test_prints_the_result():
    run = subprocess.run(
        [sys.executable, TOOL, "2", "1"], check=True, capture_output=True, text=True
    )
    assert run.stdout == "HFOV = 90.0 degrees\n"
