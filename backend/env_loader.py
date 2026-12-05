"""
FinCrew AI — Zero-Dependency Environment Loader (.env)
Automatically loads KEY=VALUE pairs from the project root `.env` (and optional `backend/.env`)
into `os.environ` without overriding already-set shell environment variables.
"""

import os
from pathlib import Path


def _parse_env_file(env_path: Path) -> int:
    loaded = 0
    if not env_path.is_file():
        return loaded

    try:
        with env_path.open("r", encoding="utf-8") as fh:
            for raw_line in fh:
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                if line.startswith("export "):
                    line = line[len("export "):].strip()

                key, value = line.split("=", 1)
                key = key.strip()
                value = value.strip()

                # Strip matching surrounding quotes
                if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
                    value = value[1:-1]

                if key and key not in os.environ:
                    os.environ[key] = value
                    loaded += 1
    except Exception as exc:
        print(f"Warning: could not parse {env_path}: {exc}")

    return loaded


def load_project_env() -> dict:
    """Loads environment variables from project root `.env` and `backend/.env`."""
    backend_dir = Path(__file__).resolve().parent
    project_root = backend_dir.parent

    # backend/.env takes precedence over root .env if both define a key; shell env takes highest precedence
    backend_count = _parse_env_file(backend_dir / ".env")
    root_count = _parse_env_file(project_root / ".env")

    return {
        "root_env": str(project_root / ".env"),
        "loaded_count": backend_count + root_count,
    }


def get_env(key: str, default: str = "") -> str:
    val = os.environ.get(key)
    if val is None or val.strip() == "":
        return default
    return val.strip()
