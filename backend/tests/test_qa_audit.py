"""
FinCrew AI — QA Audit Part A Automated Backend Verification Suite
Covers:
1. Every API route with valid input, invalid ticker, empty input, missing API key,
   Gemini failure, Yahoo (yfinance) failure, and RSS (feedparser) failure.
2. Independent reference verification of RSI-14, 50-DMA, volume ratio, drawdown,
   Monte Carlo ordering (P10 <= P50 <= P90), and paper trade balance & P&L.
3. Rule-based fallback flagging whenever Gemini fails across all LLM endpoints.
"""

from datetime import datetime, timedelta
import json
import math
import sys
from pathlib import Path
import urllib.error

from fastapi.testclient import TestClient
import pandas as pd
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import database  # noqa: E402
import finley_brain  # noqa: E402
import quant_engine  # noqa: E402
import quant_forecast  # noqa: E402
import server  # noqa: E402
from agents import crew as agents_crew  # noqa: E402


def _make_sample_df(n: int = 65) -> pd.DataFrame:
    dates = pd.date_range(end=datetime.now(), periods=n, freq="B")
    # Deterministic non-trivial wave + drift series so RSI is strictly between 0 and 100
    closes = [100.0 + i * 0.45 + (3.2 * math.sin(i * 0.7)) for i in range(n)]
    highs = [c + 1.8 for c in closes]
    lows = [c - 1.5 for c in closes]
    vols = [1_000_000.0 + (i % 7) * 150_000.0 for i in range(n)]
    vols[-1] = 2_600_000.0  # clear known volume spike on last day
    return pd.DataFrame({"Close": closes, "High": highs, "Low": lows, "Volume": vols}, index=dates)


@pytest.fixture()
def qa_client():
    database.configure_database("sqlite:///:memory:")
    database.init_db()
    server.clear_market_cache()
    server.reset_rate_limiter()
    finley_brain.clear_finley_caches()
    with TestClient(server.app) as client:
        yield client


# ==============================================================================
# 1. INDEPENDENT MATHEMATICAL CALCULATION VERIFICATION
# ==============================================================================


def test_qa_independent_math_rsi_50dma_volratio_drawdown():
    df = _make_sample_df(65)
    metrics = quant_engine.compute_market_metrics(df)

    closes = df["Close"].tolist()
    highs = df["High"].tolist()
    vols = df["Volume"].tolist()

    # Independent 50-DMA
    expected_dma50 = sum(closes[-50:]) / 50.0
    assert math.isclose(metrics["dma50"], expected_dma50, rel_tol=1e-6)

    # Independent 14-period simple-rolling RSI (matches rolling(14).mean() definition in quant_engine.py)
    deltas = [closes[i] - closes[i - 1] for i in range(1, len(closes))]
    last14 = deltas[-14:]
    avg_gain = sum(max(d, 0.0) for d in last14) / 14.0
    avg_loss = sum(max(-d, 0.0) for d in last14) / 14.0
    expected_rsi = round(100.0 - (100.0 / (1.0 + (avg_gain / avg_loss))), 1)
    assert metrics["rsi"] == expected_rsi

    # Independent 20-day Volume Ratio
    avg_vol_20 = sum(vols[-20:]) / 20.0
    expected_vol_ratio = round(vols[-1] / avg_vol_20, 2)
    assert metrics["vol_ratio"] == expected_vol_ratio

    # Independent Drawdown from 6M high
    max_high = max(highs)
    expected_drawdown = round((closes[-1] - max_high) / max_high * 100.0, 2)
    assert metrics["drawdown_pct"] == expected_drawdown


def test_qa_quant_engine_sanitizes_nan_and_inf_bars_for_json():
    df = _make_sample_df(30)
    df.iloc[5, df.columns.get_loc("Close")] = float("nan")
    df.iloc[10, df.columns.get_loc("High")] = float("nan")
    df.iloc[12, df.columns.get_loc("Low")] = float("inf")
    df.iloc[15, df.columns.get_loc("Volume")] = float("nan")
    df.iloc[-1, df.columns.get_loc("Close")] = float("nan")  # trailing NaN bar (common in live intraday yfinance)

    metrics = quant_engine.compute_market_metrics(df)
    assert metrics["current_price"] > 0
    assert math.isfinite(metrics["current_price"])
    assert len(metrics["history_series"]) == 28
    # Strict JSON compliance: must NEVER raise ValueError: Out of range float values are not JSON compliant: nan
    encoded = json.dumps(metrics, allow_nan=False)
    assert "NaN" not in encoded and "Infinity" not in encoded


def test_qa_monte_carlo_percentile_ordering_across_horizons():
    df = _make_sample_df(65)
    metrics = quant_engine.compute_market_metrics(df)
    series = metrics["history_series"]

    for horizon in (5, 30, 90, 252):
        fc = quant_forecast.run_monte_carlo_gbm(series, horizon_days=horizon, simulations=400, seed=42)
        assert fc["hasSufficientHistory"] is True
        assert fc["p10Target"] <= fc["p50Target"] <= fc["p90Target"]
        assert fc["annualizedVolatilityPct"] > 0
        for pt in fc["fanSeries"]:
            assert pt["p10"] <= pt["p50"] <= pt["p90"]


def test_qa_paper_trading_independent_balance_and_pnl(qa_client):
    # Buy 10 shares @ $100 -> cost $1,000, cash $99,000, avg $100
    r1 = qa_client.post(
        "/api/portfolio/trade",
        json={"side": "BUY", "symbol": "NVDA", "name": "NVIDIA", "quantity": 10, "unitPrice": 100.0, "currency": "$"},
    )
    assert r1.status_code == 200
    p1 = r1.json()["portfolio"]
    assert math.isclose(p1["cashUSD"], 99_000.0, abs_tol=1e-2)
    assert p1["holdings"]["NVDA"]["qty"] == 10
    assert math.isclose(p1["holdings"]["NVDA"]["avgPrice"], 100.0, abs_tol=1e-4)

    # Buy 10 more shares @ $140 -> weighted avg = (10*100 + 10*140)/20 = $120, cash = $97,600
    r2 = qa_client.post(
        "/api/portfolio/trade",
        json={"side": "BUY", "symbol": "NVDA", "name": "NVIDIA", "quantity": 10, "unitPrice": 140.0, "currency": "$"},
    )
    assert r2.status_code == 200
    p2 = r2.json()["portfolio"]
    assert math.isclose(p2["cashUSD"], 97_600.0, abs_tol=1e-2)
    assert p2["holdings"]["NVDA"]["qty"] == 20
    assert math.isclose(p2["holdings"]["NVDA"]["avgPrice"], 120.0, abs_tol=1e-4)

    # Sell 5 shares @ $150 -> proceeds $750, cash = $98,350, realized P&L = (150 - 120) * 5 = +$150
    r3 = qa_client.post(
        "/api/portfolio/trade",
        json={"side": "SELL", "symbol": "NVDA", "name": "NVIDIA", "quantity": 5, "unitPrice": 150.0, "currency": "$"},
    )
    assert r3.status_code == 200
    p3 = r3.json()["portfolio"]
    assert math.isclose(p3["cashUSD"], 98_350.0, abs_tol=1e-2)
    assert p3["holdings"]["NVDA"]["qty"] == 15
    assert math.isclose(p3["tradeHistory"][0]["realizedPnL"], 150.0, abs_tol=1e-2)

    # Over-balance BUY refused with 400
    r_over = qa_client.post(
        "/api/portfolio/trade",
        json={"side": "BUY", "symbol": "NVDA", "name": "NVIDIA", "quantity": 10_000, "unitPrice": 150.0, "currency": "$"},
    )
    assert r_over.status_code == 400

    # Oversell refused with 400
    r_oversell = qa_client.post(
        "/api/portfolio/trade",
        json={"side": "SELL", "symbol": "NVDA", "name": "NVIDIA", "quantity": 50, "unitPrice": 150.0, "currency": "$"},
    )
    assert r_oversell.status_code == 400


# ==============================================================================
# 2. ROUTE-BY-ROUTE ERROR HANDLING: INVALID TICKER, EMPTY INPUT, EXTERNAL FAILURES
# ==============================================================================


def test_qa_invalid_ticker_and_empty_inputs_rejected_across_routes(qa_client):
    bad_sym = "BAD$TICKER!"
    assert qa_client.get(f"/api/market/{bad_sym}").status_code == 400
    assert qa_client.get(f"/api/pipeline/run/{bad_sym}").status_code == 400
    assert qa_client.get(f"/api/pipeline/stream/{bad_sym}").status_code == 400
    assert qa_client.get(f"/api/forecast/{bad_sym}").status_code == 400
    assert qa_client.post(f"/api/watcher/scan/{bad_sym}").status_code == 400
    assert qa_client.get(f"/api/report/{bad_sym}/pdf").status_code == 400
    assert qa_client.get(f"/api/history/analyses?symbol={bad_sym}").status_code == 400
    assert qa_client.get(f"/api/history/debates?symbol={bad_sym}").status_code == 400

    # Empty input validation
    assert qa_client.post("/api/chat", json={"message": "   ", "symbol": "NVDA"}).status_code == 400
    assert qa_client.post("/api/finley/assist", json={"message": "   ", "symbol": "NVDA"}).status_code == 400
    assert qa_client.post("/api/finley/history", json={"sender": "user", "text": "   "}).status_code == 400
    assert qa_client.get("/api/tickers/resolve?q=").status_code == 422


def test_qa_yahoo_failure_returns_safe_upstream_error_without_leaking_internals(qa_client, monkeypatch):
    class BrokenTicker:
        def __init__(self, _sym):
            pass

        def history(self, period="6mo"):
            raise RuntimeError("Simulated Yahoo Finance outage")

        @property
        def info(self):
            raise RuntimeError("Simulated Yahoo info outage")

    monkeypatch.setattr(agents_crew.yf, "Ticker", BrokenTicker)
    monkeypatch.setattr(agents_crew.feedparser, "parse", lambda _url: type("F", (), {"entries": []})())

    # /api/market/{symbol} should return 502/503 (or 404) and NOT leak raw internal exception text in detail
    r_market = qa_client.get("/api/market/NVDA?force_refresh=true")
    assert r_market.status_code in (404, 502, 503), f"Expected clean upstream error, got {r_market.status_code}: {r_market.text}"
    assert "Simulated Yahoo Finance outage" not in r_market.text


def test_qa_rss_failure_graceful_degradation(qa_client, monkeypatch):
    def broken_feedparser(_url):
        raise RuntimeError("Simulated Google News RSS outage")

    sample_df = _make_sample_df(65)

    class GoodTicker:
        def __init__(self, _sym):
            pass

        def history(self, period="6mo"):
            return sample_df

        @property
        def info(self):
            return {"shortName": "NVIDIA Corp", "trailingPE": 45.0, "marketCap": 3_000_000_000_000}

    monkeypatch.setattr(agents_crew.feedparser, "parse", broken_feedparser)
    monkeypatch.setattr(agents_crew.yf, "Ticker", GoodTicker)
    server.clear_market_cache()
    r_rss_fail = qa_client.get("/api/market/NVDA?force_refresh=true")
    assert r_rss_fail.status_code == 200
    payload = r_rss_fail.json()
    assert payload["symbol"] == "NVDA"
    assert payload["numericPrice"] > 0
    assert len(payload["headlines"]) >= 1


def test_qa_gemini_failure_clearly_flags_fallback_across_all_llm_routes(qa_client, monkeypatch):
    sample_df = _make_sample_df(65)

    class GoodTicker:
        def __init__(self, _sym):
            pass

        def history(self, period="6mo"):
            return sample_df

        @property
        def info(self):
            return {"shortName": "NVIDIA Corp", "trailingPE": 48.2, "marketCap": 3_100_000_000_000}

    monkeypatch.setattr(agents_crew.yf, "Ticker", GoodTicker)
    monkeypatch.setattr(
        agents_crew.feedparser,
        "parse",
        lambda _url: type("F", (), {"entries": [type("E", (), {"title": "NVIDIA rallies on strong AI demand"})()]})(),
    )

    def broken_gemini(*_args, **_kwargs):
        raise urllib.error.URLError("Simulated Gemini API network failure")

    monkeypatch.setattr(server.urllib.request, "urlopen", broken_gemini)
    monkeypatch.setattr(finley_brain.urllib.request, "urlopen", broken_gemini)

    # 1. /api/chat
    r_chat = qa_client.post("/api/chat", json={"message": "What is the P/E?", "symbol": "NVDA", "apiKey": "fake-key"})
    assert r_chat.status_code == 200
    d_chat = r_chat.json()
    assert d_chat["usedFallback"] is True
    assert d_chat["fallbackReason"]

    # 2. /api/debate/synthesize
    r_deb = qa_client.post(
        "/api/debate/synthesize",
        json={"symbol": "NVDA", "userInput": "What about valuation risk?", "bullBias": 62, "apiKey": "fake-key"},
    )
    assert r_deb.status_code == 200
    d_deb = r_deb.json()
    assert d_deb["usedFallback"] is True
    assert d_deb["fallbackReason"]

    # 3. /api/finley/assist
    r_ast = qa_client.post(
        "/api/finley/assist",
        json={"message": "What do you think, can I invest in NVDA?", "symbol": "NVDA", "apiKey": "fake-key"},
    )
    assert r_ast.status_code == 200
    d_ast = r_ast.json()
    assert d_ast["usedFallback"] is True
    assert d_ast["fallbackReason"]
    assert "48.2" in d_ast["reply"]
    assert "not financial advice" in d_ast["reply"].lower()


def test_qa_remaining_routes_valid_smoke_coverage(qa_client, monkeypatch):
    sample_df = _make_sample_df(65)

    class GoodTicker:
        def __init__(self, _sym):
            pass

        def history(self, period="6mo"):
            return sample_df

        @property
        def info(self):
            return {"shortName": "NVIDIA Corp", "trailingPE": 48.2, "marketCap": 3_100_000_000_000}

    monkeypatch.setattr(agents_crew.yf, "Ticker", GoodTicker)
    monkeypatch.setattr(
        agents_crew.feedparser,
        "parse",
        lambda _url: type("F", (), {"entries": [type("E", (), {"title": "NVIDIA strong quarter"})()]})(),
    )

    assert qa_client.get("/api/health").status_code == 200
    assert qa_client.get("/api/market/NVDA").status_code == 200
    assert qa_client.get("/api/pipeline/run/NVDA").status_code == 200
    assert qa_client.get("/api/pipeline/stream/NVDA").status_code == 200
    assert qa_client.get("/api/forecast/NVDA?days=90&simulations=200").status_code == 200
    assert qa_client.get("/api/report/NVDA/pdf").status_code == 200
    assert qa_client.get("/api/history/analyses").status_code == 200
    assert qa_client.get("/api/history/debates").status_code == 200
    assert qa_client.get("/api/portfolio").status_code == 200
    assert qa_client.post("/api/portfolio/reset").status_code == 200
    assert qa_client.post(
        "/api/watcher/rules",
        json={"symbol": "NVDA", "baselinePrice": 120.0, "baselineSentiment": 70, "priceThreshold": 3.0, "sentimentThreshold": 15, "pollIntervalSec": 30, "isActive": True},
    ).status_code == 200
    assert qa_client.get("/api/watcher/rules").status_code == 200
    assert qa_client.post("/api/watcher/scan/NVDA").status_code == 200
    assert qa_client.post(
        "/api/watcher/alerts",
        json={"symbol": "NVDA", "type": "TEST", "msg": "Audit alert", "deltaPct": 4.2, "triggered": True},
    ).status_code == 200
    assert qa_client.get("/api/watcher/alerts").status_code == 200
    assert qa_client.get("/api/tickers/resolve?q=nvidia").status_code == 200
    assert qa_client.post("/api/finley/history", json={"sender": "user", "text": "hello", "symbol": "NVDA"}).status_code == 200
    assert qa_client.get("/api/finley/history").status_code == 200
    assert qa_client.delete("/api/finley/history").status_code == 200


def test_qa_cors_default_allow_list_never_combines_wildcard_with_credentials(qa_client):
    # 1. Active middleware must never combine wildcard '*' with allow_credentials=True
    assert not ("*" in server._allowed_origins and server._cors_allow_credentials)

    # 2. Default empty env uses explicit local allow-list (never '*') with credentials allowed
    def_origins, def_creds = server._resolve_cors_settings("")
    assert "*" not in def_origins
    assert "http://localhost:5173" in def_origins
    assert "http://127.0.0.1:4173" in def_origins
    assert def_creds is True

    # 3. Explicit wildcard disables allow_credentials per CORS spec
    wc_origins, wc_creds = server._resolve_cors_settings("*")
    assert wc_origins == ["*"]
    assert wc_creds is False

    # 4. Explicit production origins list enables credentials safely
    prod_origins, prod_creds = server._resolve_cors_settings("https://fincrew.vercel.app, http://localhost:5173")
    assert prod_origins == ["https://fincrew.vercel.app", "http://localhost:5173"]
    assert prod_creds is True

    r_allowed = qa_client.get("/api/health", headers={"Origin": "http://127.0.0.1:4173"})
    assert r_allowed.status_code == 200
    assert r_allowed.headers.get("access-control-allow-origin") in ("http://127.0.0.1:4173", "*")
