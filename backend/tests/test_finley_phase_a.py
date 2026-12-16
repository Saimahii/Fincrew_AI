"""
FinCrew AI — Phase A Finley Brain Automated Test Suite
Tests dynamic ticker resolution (single + ambiguous), Gemini function calling
tool selection, invalid tool argument rejection, trade/reset confirmation gates,
<=2 Gemini call cap, 30s response cache, HTTP 429 fallback handling, and request logging.
"""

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
import finley_brain  # noqa: E402
import server  # noqa: E402


@pytest.fixture()
def client(monkeypatch):
    database.configure_database("sqlite:///:memory:")
    database.init_db()
    server.clear_market_cache()
    server.reset_rate_limiter()
    finley_brain.clear_finley_caches()
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    with TestClient(server.app) as test_client:
        yield test_client


def _make_history(price: float = 128.45) -> pd.DataFrame:
    dates = pd.date_range("2026-01-01", periods=60, freq="B")
    closes = [price - 15.0 + i * 0.25 for i in range(60)]
    closes[-1] = price
    return pd.DataFrame(
        {
            "Close": closes,
            "High": [c + 2.0 for c in closes],
            "Low": [c - 2.0 for c in closes],
            "Volume": [1_500_000] * 60,
        },
        index=dates,
    )


def _mock_market(monkeypatch, price: float = 128.45):
    df = _make_history(price)

    class FakeTicker:
        def __init__(self, sym):
            self.sym = sym
            self.info = {"shortName": f"{sym} Corporation", "trailingPE": 48.2, "marketCap": 3_160_000_000_000}

        def history(self, period="6mo"):
            return df

    class FakeFeed:
        entries = [type("E", (), {"title": "Strong AI datacenter growth beats forecasts - Reuters"})()]

    monkeypatch.setattr(server.yf, "Ticker", FakeTicker)
    monkeypatch.setattr(server.feedparser, "parse", lambda _u: FakeFeed())


class _FakeHttpResp:
    def __init__(self, payload: dict):
        self._raw = json.dumps(payload).encode("utf-8")

    def read(self):
        return self._raw

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


# ------------------------------------------------------------------------------
# 1. Dynamic Ticker Resolution Tests (Exact, Dynamic Search & Ambiguity)
# ------------------------------------------------------------------------------


def test_resolve_ticker_dynamic_single_match():
    def fake_search(q):
        assert q == "Wipro"
        return [
            {"symbol": "WIPRO.NS", "shortname": "Wipro Limited", "exchDisp": "NSE", "quoteType": "EQUITY"},
            {"symbol": "WIPRO.BO", "shortname": "Wipro Limited", "exchDisp": "BSE", "quoteType": "EQUITY"},
        ]

    res = finley_brain.resolve_ticker_query("Wipro", search_fetcher=fake_search)
    assert res["status"] == "resolved"
    assert res["symbol"] == "WIPRO.NS"


def test_resolve_ticker_returns_ambiguous_when_multiple_companies_match():
    def fake_search(_q):
        return [
            {"symbol": "TATAMOTORS.NS", "shortname": "Tata Motors Limited", "exchDisp": "NSE", "quoteType": "EQUITY"},
            {"symbol": "TATASTEEL.NS", "shortname": "Tata Steel Limited", "exchDisp": "NSE", "quoteType": "EQUITY"},
            {"symbol": "TATAPOWER.NS", "shortname": "Tata Power Company", "exchDisp": "NSE", "quoteType": "EQUITY"},
        ]

    res = finley_brain.resolve_ticker_query("Tata", search_fetcher=fake_search)
    assert res["status"] == "ambiguous"
    assert len(res["candidates"]) == 3
    assert "Multiple matches found" in res["message"]


def test_resolve_ticker_endpoint_alias_works(client):
    res = client.get("/api/tickers/resolve?q=Microsoft")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "resolved"
    assert body["symbol"] == "MSFT"


# ------------------------------------------------------------------------------
# 2. Tool Argument Validation Tests
# ------------------------------------------------------------------------------


def test_validate_tool_call_rejects_bad_arguments():
    ok, _, err = finley_brain.validate_tool_call("prepare_paper_trade", {"side": "HOLD", "quantity": 5, "symbol": "NVDA"}, "NVDA")
    assert ok is False and "BUY or SELL" in err

    ok, _, err = finley_brain.validate_tool_call("prepare_paper_trade", {"side": "BUY", "quantity": -3, "symbol": "NVDA"}, "NVDA")
    assert ok is False and "greater than 0" in err

    ok, _, err = finley_brain.validate_tool_call("navigate_ui", {"view": "admin_secret"}, "NVDA")
    assert ok is False and "Invalid view" in err

    ok, _, err = finley_brain.validate_tool_call("get_forecast", {"symbol": "NVDA", "days": 999}, "NVDA")
    assert ok is False and "between 5 and 252" in err

    ok, _, err = finley_brain.validate_tool_call("unknown_tool", {}, "NVDA")
    assert ok is False and "Unknown tool" in err


# ------------------------------------------------------------------------------
# 3. Gemini Function Calling, Confirmation Gate, Max-2-Calls & Logging Tests
# ------------------------------------------------------------------------------


def test_gemini_function_calling_two_call_data_explanation_and_cache(caplog):
    call_counter = {"count": 0}

    def fake_urlopen(_req, timeout=12):
        call_counter["count"] += 1
        if call_counter["count"] == 1:
            return _FakeHttpResp({
                "candidates": [{
                    "content": {
                        "parts": [{"functionCall": {"name": "get_market_snapshot", "args": {"symbol": "NVDA"}}}]
                    }
                }]
            })
        return _FakeHttpResp({
            "candidates": [{
                "content": {
                    "parts": [{"text": "NVDA is trading at $128.45 with a P/E of 48.2 and RSI of 64.5. This is educational analysis, not financial advice."}]
                }
            }]
        })

    def fake_market(sym):
        return {
            "symbol": sym,
            "name": "NVIDIA Corporation",
            "price": "$128.45",
            "numericPrice": 128.45,
            "change": "+2.10%",
            "rsi": "64.5",
            "dma50": "$119.30",
            "pe": "48.2",
            "marketCap": "$3.16T",
            "sentiment": 78,
            "confidence": 96.4,
            "headlines": ["Strong demand"],
            "bullPoints": ["Strong moat"],
            "bearPoints": ["High P/E"],
            "thesis": "Balanced",
            "fetchedAt": "2026-12-06T15:00:00",
        }

    with caplog.at_level(logging.INFO, logger="fincrew.finley_brain"):
        res1 = finley_brain.assist_with_finley(
            message="Explain NVDA valuation and RSI",
            active_symbol="NIFTY",
            api_key="test-secret-key-abc",
            model="gemini-3.6-flash",
            market_fetcher=fake_market,
            forecast_fetcher=lambda _s, _d: {},
            portfolio_fetcher=lambda: {},
            watcher_scanner=lambda _s: {},
            fallback_responder=lambda _m, _s: "fallback",
            urlopen_fn=fake_urlopen,
        )

    assert res1["route"] == "gemini_tool_explained"
    assert res1["toolUsed"] == "get_market_snapshot"
    assert res1["geminiCalls"] == 2
    assert res1["usedFallback"] is False
    assert "$128.45" in res1["reply"]
    assert any("FINLEY_ASSIST | route=gemini_tool_explained" in r.message for r in caplog.records)
    assert not any("test-secret-key-abc" in r.message for r in caplog.records)

    # Identical repeat query hits 30s cache (0 additional Gemini calls)
    res2 = finley_brain.assist_with_finley(
        message="Explain NVDA valuation and RSI",
        active_symbol="NIFTY",
        api_key="test-secret-key-abc",
        model="gemini-3.6-flash",
        market_fetcher=fake_market,
        forecast_fetcher=lambda _s, _d: {},
        portfolio_fetcher=lambda: {},
        watcher_scanner=lambda _s: {},
        fallback_responder=lambda _m, _s: "fallback",
        urlopen_fn=fake_urlopen,
    )
    assert res2["cached"] is True
    assert call_counter["count"] == 2


def test_gemini_trade_tool_requires_confirmation_and_never_executes_directly():
    def fake_urlopen(_req, timeout=12):
        return _FakeHttpResp({
            "candidates": [{
                "content": {
                    "parts": [{
                        "functionCall": {
                            "name": "prepare_paper_trade",
                            "args": {"side": "BUY", "quantity": 5, "symbol": "NVDA"},
                        }
                    }]
                }
            }]
        })

    res = finley_brain.assist_with_finley(
        message="Buy 5 shares of NVDA",
        active_symbol="NVDA",
        api_key="test-key",
        model="gemini-3.6-flash",
        market_fetcher=lambda sym: {"symbol": sym, "price": "$128.45", "numericPrice": 128.45},
        forecast_fetcher=lambda _s, _d: {},
        portfolio_fetcher=lambda: {},
        watcher_scanner=lambda _s: {},
        fallback_responder=lambda _m, _s: "fallback",
        urlopen_fn=fake_urlopen,
    )

    assert res["requiresConfirmation"] is True
    assert res["pendingAction"]["type"] == "paper_trade"
    assert res["pendingAction"]["side"] == "BUY"
    assert res["pendingAction"]["quantity"] == 5.0
    assert res["pendingAction"]["estimatedTotal"] == 642.25
    assert res["geminiCalls"] == 1
    assert "confirm" in res["reply"].lower()


def test_gemini_invalid_tool_args_rejected_cleanly():
    def fake_urlopen(_req, timeout=12):
        return _FakeHttpResp({
            "candidates": [{
                "content": {
                    "parts": [{
                        "functionCall": {
                            "name": "prepare_paper_trade",
                            "args": {"side": "BUY", "quantity": -10, "symbol": "NVDA"},
                        }
                    }]
                }
            }]
        })

    res = finley_brain.assist_with_finley(
        message="Buy -10 shares of NVDA",
        active_symbol="NVDA",
        api_key="test-key",
        model="gemini-3.6-flash",
        market_fetcher=lambda sym: {"symbol": sym, "price": "$128.45", "numericPrice": 128.45},
        forecast_fetcher=lambda _s, _d: {},
        portfolio_fetcher=lambda: {},
        watcher_scanner=lambda _s: {},
        fallback_responder=lambda _m, _s: "fallback",
        urlopen_fn=fake_urlopen,
    )

    assert res["route"] == "gemini_tool_validation_error"
    assert res["requiresConfirmation"] is False
    assert "greater than 0" in res["reply"]


def test_gemini_429_states_limit_reached_and_uses_fallback():
    def fake_429(_req, timeout=12):
        raise urllib.error.HTTPError(
            url="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=secret-429",
            code=429,
            msg="Too Many Requests",
            hdrs=None,
            fp=io.BytesIO(b'{"error":"QUOTA_EXCEEDED"}'),
        )

    res = finley_brain.assist_with_finley(
        message="Why is NVDA volatile?",
        active_symbol="NVDA",
        api_key="secret-429",
        model="gemini-3.6-flash",
        market_fetcher=lambda sym: {"symbol": sym, "price": "$128.45", "numericPrice": 128.45},
        forecast_fetcher=lambda _s, _d: {},
        portfolio_fetcher=lambda: {},
        watcher_scanner=lambda _s: {},
        fallback_responder=lambda _m, sym: f"Grounded fallback summary for {sym}.",
        urlopen_fn=fake_429,
    )

    assert res["rateLimited"] is True
    assert res["usedFallback"] is True
    assert res["route"] == "rule_fallback_429"
    assert "rate limit reached" in res["reply"].lower()
    assert "Grounded fallback summary for NVDA" in res["reply"]


def test_finley_assist_endpoint_no_key_falls_back_cleanly(client, monkeypatch):
    _mock_market(monkeypatch, price=128.45)
    res = client.post("/api/finley/assist", json={"message": "What do you think about NVDA?", "symbol": "NVDA"})
    assert res.status_code == 200
    body = res.json()
    assert body["usedFallback"] is True
    assert body["route"] == "rule_fallback"
    assert "No GEMINI_API_KEY" in (body["fallbackReason"] or "")
    assert body["geminiCalls"] == 0
