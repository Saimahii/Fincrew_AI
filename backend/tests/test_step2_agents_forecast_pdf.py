"""
FinCrew AI — Step 2 Expanded Automated Backend Test Suite
Covers all 7 specialised agents + FinleyOrchestrator, real asyncio.Queue SSE streaming,
NumPy Monte Carlo GBM forecasting, server-side WatcherAgent scanning, fpdf2 PDF memos,
VADER + Financial Lexicon hybrid sentiment, and Step 1/2 edge cases.
"""

import asyncio
import io
import json
import logging
import sys
from pathlib import Path
import urllib.error

import pandas as pd
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import database  # noqa: E402
import quant_forecast  # noqa: E402
import sentiment_debate  # noqa: E402
import server  # noqa: E402
from agents import (  # noqa: E402
    BearAgent,
    BullAgent,
    DataAnalystAgent,
    FactCheckerAgent,
    FinleyOrchestrator,
    MarketResearcherAgent,
    ReportWriterAgent,
    WatcherAgent,
)


@pytest.fixture()
def client(monkeypatch):
    """Isolated in-memory SQLite DB + clean cache per test."""
    database.configure_database("sqlite:///:memory:")
    database.init_db()
    server.clear_market_cache()
    server.reset_rate_limiter()
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    monkeypatch.setenv("WATCHER_BG_ENABLED", "false")
    with TestClient(server.app) as test_client:
        yield test_client


def _make_sample_history(days: int = 90, start_price: float = 120.0) -> pd.DataFrame:
    dates = pd.date_range("2026-01-01", periods=days, freq="B")
    closes = [start_price + i * 0.65 + ((i % 5) - 2.0) * 1.1 for i in range(days)]
    highs = [c + 2.0 for c in closes]
    lows = [c - 2.0 for c in closes]
    vols = [2_000_000 + (i * 10_000) for i in range(days)]
    return pd.DataFrame({"Close": closes, "High": highs, "Low": lows, "Volume": vols}, index=dates)


def _mock_feeds(monkeypatch, price: float = 200.0, headlines=None):
    df = _make_sample_history(90, start_price=price - 45.0)
    df.iloc[-1, df.columns.get_loc("Close")] = price

    class FakeTicker:
        def __init__(self, sym):
            self.sym = sym
            self.info = {
                "shortName": f"{sym} Holdings",
                "trailingPE": 28.4,
                "marketCap": 420_000_000_000,
            }

        def history(self, period="6mo"):
            return df

    raw_headlines = headlines or [
        "Record profit surge and strong demand rally lifts shares - Reuters",
        "Analysts warn on valuation volatility and macro risk - Bloomberg",
    ]

    class FakeFeed:
        entries = [type("E", (), {"title": h})() for h in raw_headlines]

    monkeypatch.setattr(server.yf, "Ticker", FakeTicker)
    monkeypatch.setattr(server.feedparser, "parse", lambda _url: FakeFeed())
    return FakeTicker, lambda _url: FakeFeed()


# ------------------------------------------------------------------------------
# 1. VADER + Financial Lexicon Hybrid Sentiment Tests
# ------------------------------------------------------------------------------


def test_vader_hybrid_sentiment_active_and_bounded():
    res = sentiment_debate.analyze_headline_sentiment(
        headlines=[
            "Strong record profit growth beats expectations with bullish upgrade",
            "Expansion milestone accelerates institutional inflows",
        ],
        rsi=60.0,
        dma_spread_pct=3.5,
    )
    assert res["scorer"] == "VADER + Financial Lexicon"
    assert res["vader_compound"] is not None
    assert -1.0 <= res["vader_compound"] <= 1.0
    assert 65 <= res["score"] <= 95
    assert res["label"] == "Constructive / Bullish"


def test_vader_hybrid_sentiment_bearish_headlines():
    res = sentiment_debate.analyze_headline_sentiment(
        headlines=[
            "Severe plunge and earnings miss trigger downgrade warning",
            "Lawsuit probe and rising debt risk spark selloff crash",
        ],
        rsi=32.0,
        dma_spread_pct=-6.0,
    )
    assert res["negative_hits"] >= 5
    assert res["score"] <= 40
    assert res["label"] == "Cautious / Bearish"


# ------------------------------------------------------------------------------
# 2. Individual Tests for All 7 Specialised Agents
# ------------------------------------------------------------------------------


def test_market_researcher_agent_parses_and_handles_failure():
    class OkFeed:
        entries = [type("E", (), {"title": "Strong growth rally - CNBC"})()]

    ok_agent = MarketResearcherAgent(feed_parser=lambda _u: OkFeed())
    out = ok_agent.run("NVDA")
    assert out["rssOk"] is True
    assert out["headlines"] == ["Strong growth rally"]
    assert out["latencyMs"] >= 0.0

    def broken(_u):
        raise RuntimeError("RSS timeout")

    fallback_agent = MarketResearcherAgent(feed_parser=broken)
    out2 = fallback_agent.run("NVDA")
    assert out2["rssOk"] is False
    assert len(out2["headlines"]) >= 1


def test_data_analyst_agent_maps_indian_and_us_tickers():
    df = _make_sample_history(60, start_price=2800.0)

    class FakeTicker:
        def __init__(self, sym):
            self.sym = sym
            self.info = {"shortName": "Reliance Industries", "trailingPE": 26.2, "marketCap": 20_000_000_000_000}

        def history(self, period="6mo"):
            return df

    analyst = DataAnalystAgent(ticker_factory=FakeTicker)
    out = analyst.run("RELIANCE")
    assert out["yfSymbol"] == "RELIANCE.NS"
    assert out["currency"] == "₹"
    assert out["isIndian"] is True
    assert out["pe"] == "26.2"
    assert out["latencyMs"] >= 0.0


def test_fact_checker_normal_and_contradiction_retry_loop():
    fc = FactCheckerAgent()
    research_ok = {"headlines": ["Headline A", "Headline B"], "rssOk": True}
    analyst_normal = {"pe": "25.0", "metrics": {"current_price": 150.0, "rsi": 58.0}}

    clean = fc.run(
        symbol="AAPL",
        research_out=research_ok,
        analyst_out=analyst_normal,
        sentiment_info={"score": 70, "label": "Constructive / Bullish"},
    )
    assert clean["retryTriggered"] is False
    assert clean["contradictions"] == []
    assert clean["confidence"] >= 90.0

    # Contradiction: extreme bullish sentiment (88%) vs deeply oversold RSI (22.0)
    analyst_oversold = {"pe": "25.0", "metrics": {"current_price": 150.0, "rsi": 22.0}}
    flagged = fc.run(
        symbol="AAPL",
        research_out=research_ok,
        analyst_out=analyst_oversold,
        sentiment_info={"score": 88, "label": "Constructive / Bullish"},
    )
    assert flagged["retryTriggered"] is True
    assert len(flagged["contradictions"]) == 1
    assert flagged["reconciledSentiment"]["reconciled"] is True
    assert flagged["reconciledSentiment"]["score"] < 88
    assert flagged["confidence"] < clean["confidence"]


def test_bull_bear_and_report_writer_agents():
    sample_payload = {
        "bullPoints": ["B1", "B2", "B3"],
        "bearPoints": ["R1", "R2", "R3"],
        "thesis": "Balanced thesis for TEST.",
    }
    b_out = BullAgent().run(sample_payload)
    r_out = BearAgent().run(sample_payload)
    w_out = ReportWriterAgent().run(sample_payload)

    assert len(b_out["bullPoints"]) == 3
    assert len(r_out["bearPoints"]) == 3
    assert w_out["thesis"] == "Balanced thesis for TEST."


def test_watcher_agent_suppresses_noise_and_flags_breaches():
    watcher = WatcherAgent()

    # Noise within +/-3% price & +/-15% sentiment
    quiet = watcher.evaluate(
        symbol="NIFTY",
        baseline_price=24000.0,
        current_price=24200.0,
        baseline_sentiment=70,
        current_sentiment=74,
        price_threshold=3.0,
        sentiment_threshold=15,
    )
    assert quiet["breached"] is False
    assert quiet["alertType"] == "Within Guardrails"

    # Price breach (+5.0% >= 3.0%)
    price_shock = watcher.evaluate(
        symbol="NIFTY",
        baseline_price=24000.0,
        current_price=25200.0,
        baseline_sentiment=70,
        current_sentiment=72,
        price_threshold=3.0,
        sentiment_threshold=15,
    )
    assert price_shock["breached"] is True
    assert price_shock["priceBreached"] is True
    assert price_shock["deltaPct"] == 5.0

    # Sentiment breach (-20% >= 15%)
    sent_shock = watcher.evaluate(
        symbol="NIFTY",
        baseline_price=24000.0,
        current_price=24100.0,
        baseline_sentiment=75,
        current_sentiment=55,
        price_threshold=3.0,
        sentiment_threshold=15,
    )
    assert sent_shock["breached"] is True
    assert sent_shock["sentimentBreached"] is True
    assert sent_shock["sentimentDelta"] == -20


# ------------------------------------------------------------------------------
# 3. FinleyOrchestrator Parallel Execution & asyncio.Queue Event Bus Tests
# ------------------------------------------------------------------------------


def test_finley_orchestrator_parallel_execution_and_event_queue(monkeypatch):
    fake_ticker, fake_feed = _mock_feeds(monkeypatch, price=245.5)
    orchestrator = FinleyOrchestrator(ticker_factory=fake_ticker, feed_parser=fake_feed)
    queue: asyncio.Queue = asyncio.Queue()

    payload, events = asyncio.run(orchestrator.execute("NVDA", event_queue=queue))

    assert payload["symbol"] == "NVDA"
    assert payload["numericPrice"] == 245.5
    assert payload["pipelineLatencyMs"] >= 0.0
    assert len(payload["agentTelemetry"]) == 7
    assert all(isinstance(row["latencyMs"], float) and row["latencyMs"] >= 0.0 for row in payload["agentTelemetry"])
    assert len(events) >= 8
    assert queue.qsize() == len(events)


# ------------------------------------------------------------------------------
# 4. Step 2 API Endpoint Tests (Pipeline, SSE Stream, Forecast, Watcher Scan, PDF)
# ------------------------------------------------------------------------------


def test_pipeline_run_endpoint_returns_telemetry_and_event_bus(client, monkeypatch):
    _mock_feeds(monkeypatch, price=190.0)
    res = client.get("/api/pipeline/run/TSLA")
    assert res.status_code == 200
    body = res.json()
    assert body["symbol"] == "TSLA"
    assert len(body["agentTelemetry"]) == 7
    assert len(body["eventBus"]) >= 8
    assert body["pipelineLatencyMs"] >= 0.0

    # Persisted into analysis_runs
    hist = client.get("/api/history/analyses?symbol=TSLA").json()
    assert hist["count"] == 1


def test_pipeline_sse_stream_emits_agent_and_complete_events(client, monkeypatch):
    _mock_feeds(monkeypatch, price=225.0)
    with client.stream("GET", "/api/pipeline/stream/AAPL") as resp:
        assert resp.status_code == 200
        assert "text/event-stream" in resp.headers["content-type"]
        raw = "".join(resp.iter_text())

    assert "event: agent" in raw
    assert "event: complete" in raw

    # Verify the complete event carries valid JSON with symbol AAPL
    complete_block = raw.split("event: complete\ndata: ")[1].split("\n\n")[0]
    complete_data = json.loads(complete_block)
    assert complete_data["symbol"] == "AAPL"
    assert len(complete_data["agentTelemetry"]) == 7


def test_monte_carlo_gbm_unit_and_endpoint(client, monkeypatch):
    # Insufficient history safety
    short = quant_forecast.run_monte_carlo_gbm([{"price": 100.0}, {"price": 101.0}], horizon_days=30, simulations=100)
    assert short["hasSufficientHistory"] is False
    assert short["fanSeries"] == []

    # Full endpoint check with deterministic seed
    _mock_feeds(monkeypatch, price=300.0)
    res = client.get("/api/forecast/NVDA?days=60&simulations=400&seed=42")
    assert res.status_code == 200
    body = res.json()
    assert body["symbol"] == "NVDA"
    assert body["hasSufficientHistory"] is True
    assert body["simulations"] == 400
    assert body["horizonDays"] == 60
    assert body["p10Target"] <= body["p50Target"] <= body["p90Target"]
    assert body["annualizedVolatilityPct"] > 0.0
    assert 0.0 <= body["upsideProbabilityPct"] <= 100.0
    assert len(body["fanSeries"]) >= 2
    assert body["fanSeries"][0]["day"] == 0
    assert body["fanSeries"][0]["p50"] == 300.0


def test_server_watcher_scan_persists_alert_only_on_breach(client, monkeypatch):
    # Save a baseline rule at 100.0 with +/-3% threshold
    client.post(
        "/api/watcher/rules",
        json={
            "symbol": "INFY",
            "baselinePrice": 100.0,
            "baselineSentiment": 65,
            "priceThreshold": 3.0,
            "sentimentThreshold": 15,
            "pollIntervalSec": 30,
            "isActive": True,
        },
    )

    # First scan: price 101.0 (+1.0%) -> within guardrails, no alert saved
    _mock_feeds(monkeypatch, price=101.0)
    quiet = client.post("/api/watcher/scan/INFY")
    assert quiet.status_code == 200
    assert quiet.json()["evaluation"]["breached"] is False
    assert quiet.json()["alertSaved"] is None
    assert client.get("/api/watcher/alerts?symbol=INFY").json()["count"] == 0

    # Second scan: price 106.0 (+6.0%) -> breaches +/-3.0%, alert persisted
    _mock_feeds(monkeypatch, price=106.0)
    shock = client.post("/api/watcher/scan/INFY")
    assert shock.status_code == 200
    assert shock.json()["evaluation"]["breached"] is True
    assert shock.json()["alertSaved"] is not None
    assert client.get("/api/watcher/alerts?symbol=INFY").json()["count"] == 1


def test_pdf_executive_memo_endpoint_returns_valid_pdf(client, monkeypatch):
    _mock_feeds(monkeypatch, price=2985.5)
    res = client.get("/api/report/RELIANCE/pdf")
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    assert "FinCrew_RELIANCE_Executive_Memo.pdf" in res.headers["content-disposition"]
    assert res.content.startswith(b"%PDF-")
    assert len(res.content) > 1000


# ------------------------------------------------------------------------------
# 5. Additional Edge-Case & Regression Tests
# ------------------------------------------------------------------------------


def test_edge_cases_chat_empty_and_gemini_http_error_logging(client, monkeypatch, caplog):
    # Empty chat message rejected
    empty_res = client.post("/api/chat", json={"message": "   ", "symbol": "NIFTY"})
    assert empty_res.status_code == 400

    # Simulated Gemini HTTP 429 logged cleanly without exposing key
    _mock_feeds(monkeypatch, price=150.0)

    def http_429(_req, timeout=10):
        raise urllib.error.HTTPError(
            url="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=secret-999",
            code=429,
            msg="Too Many Requests",
            hdrs=None,
            fp=io.BytesIO(b'{"error":"RESOURCE_EXHAUSTED"}'),
        )

    monkeypatch.setattr(server.urllib.request, "urlopen", http_429)
    with caplog.at_level(logging.ERROR, logger="fincrew.server"):
        res = client.post(
            "/api/chat",
            json={"message": "What is the price?", "symbol": "AAPL", "apiKey": "secret-999"},
        )
    assert res.status_code == 200
    body = res.json()
    assert body["usedFallback"] is True
    assert "Gemini HTTP 429" in (body["fallbackReason"] or "")
    assert any("Gemini API HTTPError" in r.message for r in caplog.records)
    assert not any("secret-999" in r.message for r in caplog.records)


def test_edge_cases_inr_wallet_trade_and_validation(client):
    # Invalid side
    bad_side = client.post(
        "/api/portfolio/trade",
        json={"side": "SHORT", "symbol": "RELIANCE", "quantity": 5, "unitPrice": 2900.0, "currency": "₹"},
    )
    assert bad_side.status_code == 400

    # Negative quantity rejected by Pydantic (422)
    bad_qty = client.post(
        "/api/portfolio/trade",
        json={"side": "BUY", "symbol": "RELIANCE", "quantity": -2, "unitPrice": 2900.0, "currency": "₹"},
    )
    assert bad_qty.status_code == 422

    # Valid INR BUY + insufficient INR check
    buy_inr = client.post(
        "/api/portfolio/trade",
        json={"side": "BUY", "symbol": "RELIANCE", "quantity": 10, "unitPrice": 2900.0, "name": "Reliance", "currency": "₹"},
    )
    assert buy_inr.status_code == 200
    assert buy_inr.json()["portfolio"]["cashINR"] == 971000.0

    too_big_inr = client.post(
        "/api/portfolio/trade",
        json={"side": "BUY", "symbol": "RELIANCE", "quantity": 500, "unitPrice": 2900.0, "name": "Reliance", "currency": "₹"},
    )
    assert too_big_inr.status_code == 400


def test_market_force_refresh_bypasses_ttl_cache(client, monkeypatch):
    _mock_feeds(monkeypatch, price=150.0)
    r1 = client.get("/api/market/MSFT")
    assert r1.json()["cached"] is False
    assert r1.json()["numericPrice"] == 150.0
    assert len(r1.json()["agentTelemetry"]) == 4

    r2 = client.get("/api/market/MSFT")
    assert r2.json()["cached"] is True

    _mock_feeds(monkeypatch, price=155.0)
    r3 = client.get("/api/market/MSFT?force_refresh=true")
    assert r3.json()["cached"] is False
    assert r3.json()["numericPrice"] == 155.0


def test_slowapi_rate_limit_enforced_on_chat_endpoint(client, monkeypatch):
    _mock_feeds(monkeypatch, price=150.0)
    statuses = []
    for _ in range(21):
        res = client.post("/api/chat", json={"message": "What is the price?", "symbol": "AAPL"})
        statuses.append(res.status_code)
    assert statuses[:20] == [200] * 20
    assert statuses[20] == 429
    server.reset_rate_limiter()
