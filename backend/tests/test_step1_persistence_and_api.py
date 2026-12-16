"""
FinCrew AI — Step 1 Automated Backend Tests
Tests quant_engine, sentiment_debate, Gemini model/fallback logging, ticker validation,
TTL market cache, Paper Trading persistence, Watcher persistence, and History APIs
against an isolated temporary SQLite database.
"""

import logging
import sys
from pathlib import Path
import urllib.error

import pandas as pd
import pytest
from fastapi.testclient import TestClient

# Ensure backend directory is importable consistently
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import database  # noqa: E402
import quant_engine  # noqa: E402
import sentiment_debate  # noqa: E402
import server  # noqa: E402


@pytest.fixture()
def client(monkeypatch):
    """Creates an isolated in-memory SQLite database and FastAPI TestClient per test."""
    database.configure_database("sqlite:///:memory:")
    database.init_db()
    server.clear_market_cache()
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    with TestClient(server.app) as test_client:
        yield test_client


def _make_sample_history(days: int = 60, start_price: float = 100.0) -> pd.DataFrame:
    dates = pd.date_range("2026-01-01", periods=days, freq="B")
    closes = [start_price + i * 0.8 + ((i % 4) - 1.5) * 0.5 for i in range(days)]
    highs = [c + 1.5 for c in closes]
    lows = [c - 1.5 for c in closes]
    vols = [1_000_000 + (i * 5_000) for i in range(days)]
    return pd.DataFrame({"Close": closes, "High": highs, "Low": lows, "Volume": vols}, index=dates)


def _mock_market_feeds(monkeypatch, price: float = 150.0):
    sample_df = _make_sample_history(60, start_price=price - 40.0)
    sample_df.iloc[-1, sample_df.columns.get_loc("Close")] = price

    class FakeTicker:
        def __init__(self, sym):
            self.sym = sym
            self.info = {
                "shortName": f"{sym} Corp",
                "trailingPE": 24.5,
                "marketCap": 250_000_000_000,
            }

        def history(self, period="6mo"):
            return sample_df

    class FakeFeed:
        entries = [
            type("E", (), {"title": "Earnings beat drives strong growth rally - Financial Times"})(),
            type("E", (), {"title": "Analysts note margin risk amid macro volatility - Reuters"})(),
        ]

    monkeypatch.setattr(server.yf, "Ticker", FakeTicker)
    monkeypatch.setattr(server.feedparser, "parse", lambda _url: FakeFeed())


# ------------------------------------------------------------------------------
# 1. Quantitative & Sentiment Engine Unit Tests
# ------------------------------------------------------------------------------


def test_quant_engine_handles_empty_dataframe():
    metrics = quant_engine.compute_market_metrics(pd.DataFrame())
    assert metrics["current_price"] == 0.0
    assert metrics["rsi"] == 50.0
    assert metrics["history_series"] == []


def test_quant_engine_computes_valid_indicators():
    df = _make_sample_history(60, start_price=200.0)
    metrics = quant_engine.compute_market_metrics(df)
    assert metrics["current_price"] == pytest.approx(float(df["Close"].iloc[-1]), rel=1e-4)
    assert 0.0 <= metrics["rsi"] <= 100.0
    assert metrics["dma50"] > 0
    assert metrics["high_6m"] >= metrics["current_price"]
    assert metrics["low_6m"] <= metrics["current_price"]
    assert len(metrics["history_series"]) == 60


def test_sentiment_lexicon_and_debate_builder():
    sent = sentiment_debate.analyze_headline_sentiment(
        headlines=["Company posts record profit surge and strong growth"],
        rsi=62.0,
        dma_spread_pct=4.0,
    )
    assert 15 <= sent["score"] <= 95
    assert sent["positive_hits"] >= 3
    assert sent["label"] == "Constructive / Bullish"

    metrics = quant_engine.compute_market_metrics(_make_sample_history(60, start_price=100.0))
    debate = sentiment_debate.build_grounded_debate(
        symbol="NVDA",
        company_name="NVIDIA Corp",
        currency="$",
        metrics=metrics,
        pe="30.0",
        market_cap="$2.50T",
        headlines=["Strong demand surge drives breakout"],
        sentiment_info=sent,
    )
    assert len(debate["bullPoints"]) == 3
    assert len(debate["bearPoints"]) == 3
    assert len(debate["debateRounds"]) == 5


# ------------------------------------------------------------------------------
# 2. Health, Ticker Validation, Market Cache & Analysis History Tests
# ------------------------------------------------------------------------------


def test_health_defaults_to_gemini_36_flash_and_db_ok(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["gemini_model"] == "gemini-3.6-flash"
    assert body["database_ok"] is True
    assert body["database_dialect"] == "sqlite"


def test_health_respects_custom_gemini_model_env(client, monkeypatch):
    monkeypatch.setenv("GEMINI_MODEL", "gemini-2.5-flash")
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["gemini_model"] == "gemini-2.5-flash"


def test_invalid_ticker_rejected_with_400(client):
    res = client.get("/api/market/BAD$TICKER!!")
    assert res.status_code == 400


def test_market_endpoint_caches_and_persists_analysis_run(client, monkeypatch):
    _mock_market_feeds(monkeypatch, price=182.5)

    first = client.get("/api/market/AAPL")
    assert first.status_code == 200
    first_data = first.json()
    assert first_data["symbol"] == "AAPL"
    assert first_data["cached"] is False
    assert first_data["numericPrice"] == 182.5

    second = client.get("/api/market/AAPL")
    assert second.status_code == 200
    assert second.json()["cached"] is True

    hist = client.get("/api/history/analyses?symbol=AAPL")
    assert hist.status_code == 200
    hist_data = hist.json()
    assert hist_data["count"] == 1
    assert hist_data["items"][0]["symbol"] == "AAPL"


# ------------------------------------------------------------------------------
# 3. Gemini Fallback Reporting & Error Logging Tests
# ------------------------------------------------------------------------------


def test_chat_reports_rule_based_fallback_when_no_key(client, monkeypatch):
    _mock_market_feeds(monkeypatch, price=150.0)
    res = client.post("/api/chat", json={"message": "What is the RSI?", "symbol": "AAPL"})
    assert res.status_code == 200
    data = res.json()
    assert data["usedFallback"] is True
    assert "No GEMINI_API_KEY" in (data["fallbackReason"] or "")
    assert "Rule-Based Fallback" in data["model"]


def test_chat_logs_gemini_error_instead_of_hiding(client, monkeypatch, caplog):
    _mock_market_feeds(monkeypatch, price=150.0)

    def fail_urlopen(_req, timeout=10):
        raise urllib.error.URLError("Simulated DNS failure")

    monkeypatch.setattr(server.urllib.request, "urlopen", fail_urlopen)

    with caplog.at_level(logging.ERROR, logger="fincrew.server"):
        res = client.post(
            "/api/chat",
            json={"message": "Explain bull case", "symbol": "AAPL", "apiKey": "fake-test-key"},
        )

    assert res.status_code == 200
    data = res.json()
    assert data["usedFallback"] is True
    assert "Gemini network error" in (data["fallbackReason"] or "")
    assert any("Gemini API URLError" in rec.message for rec in caplog.records)
    # Ensure secret key is never logged
    assert not any("fake-test-key" in rec.message for rec in caplog.records)


def test_debate_synthesize_persists_session_and_reports_fallback(client, monkeypatch):
    _mock_market_feeds(monkeypatch, price=210.0)
    res = client.post(
        "/api/debate/synthesize",
        json={"symbol": "NVDA", "userInput": "I want a 3-year safe hold", "bullBias": 60},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["usedFallback"] is True
    assert body["symbol"] == "NVDA"
    assert "finalVerdict" in body

    hist = client.get("/api/history/debates?symbol=NVDA")
    assert hist.status_code == 200
    items = hist.json()["items"]
    assert len(items) == 1
    assert items[0]["userInput"] == "I want a 3-year safe hold"


# ------------------------------------------------------------------------------
# 4. Paper Trading Persistence Tests (Single Default Workspace)
# ------------------------------------------------------------------------------


def test_paper_trading_full_lifecycle(client):
    # Initial seeded balance
    initial = client.get("/api/portfolio").json()
    assert initial["cashUSD"] == 100000.0
    assert initial["cashINR"] == 1000000.0
    assert initial["holdings"] == {}

    # Buy 10 NVDA @ $120
    buy_res = client.post(
        "/api/portfolio/trade",
        json={"side": "BUY", "symbol": "NVDA", "quantity": 10, "unitPrice": 120.0, "name": "NVIDIA", "currency": "$"},
    )
    assert buy_res.status_code == 200
    p1 = buy_res.json()["portfolio"]
    assert p1["cashUSD"] == 98800.0
    assert p1["holdings"]["NVDA"]["qty"] == 10
    assert p1["holdings"]["NVDA"]["avgPrice"] == 120.0
    assert len(p1["tradeHistory"]) == 1

    # Insufficient funds rejected
    too_much = client.post(
        "/api/portfolio/trade",
        json={"side": "BUY", "symbol": "NVDA", "quantity": 10000, "unitPrice": 120.0, "name": "NVIDIA", "currency": "$"},
    )
    assert too_much.status_code == 400

    # Sell 4 NVDA @ $150 -> Realized P&L = +$120
    sell_res = client.post(
        "/api/portfolio/trade",
        json={"side": "SELL", "symbol": "NVDA", "quantity": 4, "unitPrice": 150.0, "name": "NVIDIA", "currency": "$"},
    )
    assert sell_res.status_code == 200
    assert sell_res.json()["realizedPnL"] == 120.0
    p2 = sell_res.json()["portfolio"]
    assert p2["cashUSD"] == 99400.0
    assert p2["holdings"]["NVDA"]["qty"] == 6

    # Oversell rejected
    oversell = client.post(
        "/api/portfolio/trade",
        json={"side": "SELL", "symbol": "NVDA", "quantity": 10, "unitPrice": 150.0, "name": "NVIDIA", "currency": "$"},
    )
    assert oversell.status_code == 400

    # Reset restores default balances and clears holdings/trades
    reset_res = client.post("/api/portfolio/reset")
    assert reset_res.status_code == 200
    p3 = reset_res.json()["portfolio"]
    assert p3["cashUSD"] == 100000.0
    assert p3["holdings"] == {}
    assert p3["tradeHistory"] == []


# ------------------------------------------------------------------------------
# 5. Watcher Rules & Alerts Persistence Tests
# ------------------------------------------------------------------------------


def test_watcher_rules_and_alerts_persistence(client):
    upsert = client.post(
        "/api/watcher/rules",
        json={
            "symbol": "RELIANCE",
            "baselinePrice": 2950.0,
            "baselineSentiment": 72,
            "priceThreshold": 2.5,
            "sentimentThreshold": 15,
            "pollIntervalSec": 30,
            "isActive": True,
        },
    )
    assert upsert.status_code == 200
    assert upsert.json()["rule"]["symbol"] == "RELIANCE"

    rules = client.get("/api/watcher/rules").json()
    assert rules["count"] == 1
    assert rules["rules"][0]["priceThreshold"] == 2.5

    alert_res = client.post(
        "/api/watcher/alerts",
        json={
            "symbol": "RELIANCE",
            "type": "Live Price Breach",
            "msg": "RELIANCE moved +3.2% above baseline.",
            "deltaPct": 3.2,
            "triggered": True,
        },
    )
    assert alert_res.status_code == 200

    alerts = client.get("/api/watcher/alerts?symbol=RELIANCE").json()
    assert alerts["count"] == 1
    assert alerts["alerts"][0]["deltaPct"] == 3.2
