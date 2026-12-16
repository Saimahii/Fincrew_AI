"""
FinCrew AI — SQLAlchemy Database Configuration & Session Management
Supports Neon PostgreSQL via DATABASE_URL in production and falls back cleanly
to a local SQLite database (`backend/fincrew.db`) for zero-config local execution.
Single default workspace ("default") — no authentication/JWT required.
"""

from pathlib import Path
from typing import Generator
import logging

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker, Session
from sqlalchemy.pool import StaticPool

if __package__:
    from backend.env_loader import load_project_env, get_env
else:
    from env_loader import load_project_env, get_env

logger = logging.getLogger("fincrew.database")

load_project_env()

DEFAULT_WORKSPACE_ID = "default"
DEFAULT_CASH_USD = 100000.0
DEFAULT_CASH_INR = 1000000.0


class Base(DeclarativeBase):
    pass


def _resolve_database_url(override_url: str | None = None) -> str:
    raw = (override_url or get_env("DATABASE_URL") or "").strip()
    if not raw:
        backend_dir = Path(__file__).resolve().parent
        sqlite_path = (backend_dir / "fincrew.db").as_posix()
        return f"sqlite:///{sqlite_path}"

    # Render / Neon sometimes supply legacy `postgres://` prefix
    if raw.startswith("postgres://"):
        raw = "postgresql://" + raw[len("postgres://"):]
    return raw


def _build_engine(database_url: str):
    if database_url.startswith("sqlite"):
        kwargs = {
            "connect_args": {"check_same_thread": False},
            "future": True,
        }
        if database_url in ("sqlite://", "sqlite:///:memory:"):
            kwargs["poolclass"] = StaticPool
        return create_engine(database_url, **kwargs)
    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_recycle=300,
        future=True,
    )


DATABASE_URL = _resolve_database_url()
engine = _build_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def configure_database(database_url: str) -> None:
    """Rebinds the SQLAlchemy engine & SessionLocal (primarily for isolated tests)."""
    global DATABASE_URL, engine, SessionLocal
    try:
        engine.dispose()
    except Exception:
        pass
    DATABASE_URL = _resolve_database_url(database_url)
    engine = _build_engine(DATABASE_URL)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def create_session() -> Session:
    """Returns a fresh Session bound to the currently configured engine."""
    return SessionLocal()


def get_db() -> Generator[Session, None, None]:
    db = create_session()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Creates all tables and seeds the single default workspace portfolio if missing."""
    if __package__:
        import backend.models  # noqa: F401
        from backend.models import Portfolio
    else:
        import models  # noqa: F401
        from models import Portfolio

    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        existing = (
            db.query(Portfolio)
            .filter(Portfolio.workspace_id == DEFAULT_WORKSPACE_ID)
            .first()
        )
        if not existing:
            db.add(
                Portfolio(
                    workspace_id=DEFAULT_WORKSPACE_ID,
                    cash_usd=DEFAULT_CASH_USD,
                    cash_inr=DEFAULT_CASH_INR,
                )
            )
            db.commit()
    except Exception as exc:
        db.rollback()
        logger.error("Failed to initialize default workspace portfolio: %s", exc)
        raise
    finally:
        db.close()


def check_db_health() -> dict:
    """Verifies database connectivity without exposing credentials."""
    dialect = engine.dialect.name
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"ok": True, "dialect": dialect}
    except Exception as exc:
        logger.error("Database health check failed (%s): %s", dialect, exc)
        return {"ok": False, "dialect": dialect}
