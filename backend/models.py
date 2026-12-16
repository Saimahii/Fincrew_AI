"""
FinCrew AI — SQLAlchemy ORM Models (Single Default Workspace)
Stores Paper Trading portfolios/holdings/trades, verified Analysis Runs,
Debate Sessions, and Watcher Rules/Alerts in SQLite (dev) or Neon PostgreSQL (prod).
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    Integer,
    String,
    Text,
    UniqueConstraint,
)

try:
    from database import Base, DEFAULT_WORKSPACE_ID, DEFAULT_CASH_USD, DEFAULT_CASH_INR
except ImportError:
    from backend.database import Base, DEFAULT_WORKSPACE_ID, DEFAULT_CASH_USD, DEFAULT_CASH_INR


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Portfolio(Base):
    __tablename__ = "portfolios"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(String(64), unique=True, nullable=False, default=DEFAULT_WORKSPACE_ID, index=True)
    cash_usd = Column(Float, nullable=False, default=DEFAULT_CASH_USD)
    cash_inr = Column(Float, nullable=False, default=DEFAULT_CASH_INR)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)


class Holding(Base):
    __tablename__ = "holdings"
    __table_args__ = (UniqueConstraint("workspace_id", "symbol", name="uq_holding_workspace_symbol"),)

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(String(64), nullable=False, default=DEFAULT_WORKSPACE_ID, index=True)
    symbol = Column(String(24), nullable=False, index=True)
    name = Column(String(160), nullable=False)
    qty = Column(Float, nullable=False)
    avg_price = Column(Float, nullable=False)
    currency = Column(String(8), nullable=False, default="$")
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)


class Trade(Base):
    __tablename__ = "trades"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(String(64), nullable=False, default=DEFAULT_WORKSPACE_ID, index=True)
    side = Column(String(8), nullable=False)  # BUY or SELL
    symbol = Column(String(24), nullable=False, index=True)
    name = Column(String(160), nullable=False)
    qty = Column(Float, nullable=False)
    price = Column(Float, nullable=False)
    total = Column(Float, nullable=False)
    realized_pnl = Column(Float, nullable=True)
    currency = Column(String(8), nullable=False, default="$")
    executed_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False, index=True)


class AnalysisRun(Base):
    __tablename__ = "analysis_runs"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(String(64), nullable=False, default=DEFAULT_WORKSPACE_ID, index=True)
    symbol = Column(String(24), nullable=False, index=True)
    name = Column(String(160), nullable=False)
    price_display = Column(String(48), nullable=False)
    numeric_price = Column(Float, nullable=False, default=0.0)
    change_str = Column(String(32), nullable=False, default="+0.00%")
    rsi = Column(String(16), nullable=False, default="50.0")
    dma50_display = Column(String(48), nullable=False, default="N/A")
    pe = Column(String(32), nullable=False, default="N/A")
    market_cap = Column(String(48), nullable=False, default="N/A")
    sentiment = Column(Integer, nullable=False, default=50)
    confidence = Column(Float, nullable=False, default=90.0)
    thesis = Column(Text, nullable=False, default="")
    is_live = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False, index=True)


class DebateSession(Base):
    __tablename__ = "debate_sessions"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(String(64), nullable=False, default=DEFAULT_WORKSPACE_ID, index=True)
    symbol = Column(String(24), nullable=False, index=True)
    user_input = Column(Text, nullable=False, default="")
    bull_bias = Column(Integer, nullable=False, default=60)
    adjusted_bull_bias = Column(Integer, nullable=False, default=60)
    verdict_badge = Column(String(120), nullable=False)
    bull_response = Column(Text, nullable=False)
    bear_response = Column(Text, nullable=False)
    final_verdict = Column(Text, nullable=False)
    model = Column(String(120), nullable=False)
    used_fallback = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False, index=True)


class WatcherRule(Base):
    __tablename__ = "watcher_rules"
    __table_args__ = (UniqueConstraint("workspace_id", "symbol", name="uq_watcher_workspace_symbol"),)

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(String(64), nullable=False, default=DEFAULT_WORKSPACE_ID, index=True)
    symbol = Column(String(24), nullable=False, index=True)
    baseline_price = Column(Float, nullable=False)
    baseline_sentiment = Column(Integer, nullable=False, default=70)
    price_threshold = Column(Float, nullable=False, default=3.0)
    sentiment_threshold = Column(Integer, nullable=False, default=15)
    poll_interval_sec = Column(Integer, nullable=False, default=30)
    is_active = Column(Boolean, nullable=False, default=False)
    locked_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False)


class WatcherAlert(Base):
    __tablename__ = "watcher_alerts"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(String(64), nullable=False, default=DEFAULT_WORKSPACE_ID, index=True)
    symbol = Column(String(24), nullable=False, index=True)
    alert_type = Column(String(64), nullable=False)
    message = Column(Text, nullable=False)
    delta_pct = Column(Float, nullable=True)
    triggered = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False, index=True)


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(String(64), nullable=False, default=DEFAULT_WORKSPACE_ID, index=True)
    sender = Column(String(16), nullable=False)  # 'user' or 'finley'
    text = Column(Text, nullable=False)
    model = Column(String(160), nullable=True)
    tool_used = Column(String(80), nullable=True)
    screen_data_json = Column(Text, nullable=True)
    used_fallback = Column(Boolean, nullable=False, default=False)
    fallback_reason = Column(Text, nullable=True)
    symbol = Column(String(24), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow, nullable=False, index=True)
