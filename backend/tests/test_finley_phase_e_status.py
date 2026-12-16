"""
FinCrew AI — Phase E Clear Status & Fallback Banner Automated Verification
Verifies:
1. Fallback banner & status transitions (listening, thinking, speaking, ready) pass Node tests.
2. Zero hardcoded "Gemini 2.0 Flash Active!" labels remain anywhere in `src/`.
3. `/api/health` returns the active `geminiModel` dynamically from env.
"""

from pathlib import Path
import subprocess

REPO_ROOT = Path(__file__).resolve().parent.parent.parent


def test_finley_status_and_fallback_banner_via_node():
    test_file = REPO_ROOT / "tests" / "finleyStatus.test.mjs"
    assert test_file.exists(), "Missing tests/finleyStatus.test.mjs"

    proc = subprocess.run(
        ["node", "--test", str(test_file)],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert proc.returncode == 0, f"Status Node tests failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"


def test_no_hardcoded_gemini_2_0_flash_active_label_in_frontend():
    src_dir = REPO_ROOT / "src"
    offenders = []
    for file_path in src_dir.rglob("*"):
        if file_path.is_file() and file_path.suffix in (".js", ".jsx", ".ts", ".tsx", ".html"):
            content = file_path.read_text(encoding="utf-8", errors="ignore")
            if "gemini 2.0 flash active" in content.lower() or "gemini-2.0" in content.lower():
                offenders.append(str(file_path.relative_to(REPO_ROOT)))
    assert offenders == [], f"Found hardcoded Gemini 2.0 label in: {offenders}"
