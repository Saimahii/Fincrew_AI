"""
FinCrew AI — Phase D Guided Tour Automated Verification
Executes the Node ESM test suite for `src/utils/guidedTour.js` so `pytest`
validates tour next/back/repeat/pause/resume/exit, single-feature tours,
trigger matching, and 0-Gemini-call read-only guarantees in one pass.
"""

from pathlib import Path
import subprocess

REPO_ROOT = Path(__file__).resolve().parent.parent.parent


def test_guided_tour_state_machine_and_triggers_via_node():
    test_file = REPO_ROOT / "tests" / "guidedTour.test.mjs"
    assert test_file.exists(), "Missing tests/guidedTour.test.mjs"

    proc = subprocess.run(
        ["node", "--test", str(test_file)],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert proc.returncode == 0, f"Guided tour Node tests failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
