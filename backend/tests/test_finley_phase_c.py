"""
FinCrew AI — Phase C Finley Memory & Follow-Up Automated Tests
Verifies:
1. Recent conversation turns are forwarded to Gemini in `contents` and follow-ups like
   "What about its P/E?" resolve to the previously discussed ticker (NVDA), not the default NIFTY.
2. Rule-based fallback resolves pronoun follow-ups ("What about its P/E?") to the recently
   discussed ticker and returns its exact backend P/E ratio.
3. Chat history persists across requests/reloads via GET/POST/DELETE /api/finley/history.
4. Even when a follow-up POST /api/finley/assist omits explicit `history`, persisted DB turns
   supply conversation memory so "What about its P/E?" still resolves to NVDA.
"""

from datetime import datetime
import json
import sys
from pathlib import Path

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import database  # noqa: E402
import finley_brain  # noqa: E402
import server  # noqa: E402


class _FakeHttpResp:
    def __init__(self, payload: dict):
        self._raw = json.dumps(payload).encode("utf-8")

    def read(self):
        return self._raw

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


def _mock_market_data(sym: str, force_refresh: bool = False) -> dict:
    now_iso = datetime.now().isoformat()
    if sym.upper() == "NVDA":
        return {
            "symbol": "NVDA",
            "name": "NVIDIA Corporation",
            "price": "$138.40",
            "numericPrice": 138.40,
            "change": "+2.15%",
            "rsi": "61.4",
            "dma50": "$129.10",
            "pe": "48.2",
            "marketCap": "$3.40T",
            "sentiment": 78,
            "confidence": 96.2,
            "headlines": ["NVIDIA announces next-gen AI inference platform"],
            "bullPoints": ["Strong data-center revenue momentum."],
            "bearPoints": ["Elevated valuation multiple and supply concentration."],
            "thesis": "Strong growth momentum balanced by valuation sensitivity.",
            "fetchedAt": now_iso,
        }
    return {
        "symbol": "NIFTY",
        "name": "NIFTY 50 Index",
        "price": "₹24,510.00",
        "numericPrice": 24510.0,
        "change": "+0.42%",
        "rsi": "53.1",
        "dma50": "₹24,100.00",
        "pe": "22.5",
        "marketCap": "Index",
        "sentiment": 64,
        "confidence": 94.8,
        "headlines": ["NIFTY 50 steady on domestic institutional inflows"],
        "bullPoints": ["Broad domestic liquidity."],
        "bearPoints": ["Global rate sensitivity."],
        "thesis": "Balanced index trend.",
        "fetchedAt": now_iso,
    }


@pytest.fixture()
def isolated_client(monkeypatch):
    database.configure_database("sqlite:///:memory:")
    database.init_db()
    server.clear_market_cache()
    server.reset_rate_limiter()
    finley_brain.clear_finley_caches()
    monkeypatch.setattr(server, "get_live_market_data", _mock_market_data)
    monkeypatch.setattr(
        server,
        "run_monte_carlo_gbm",
        lambda history_series, horizon_days=90, simulations=500: {
            "horizonDays": horizon_days,
            "simulations": simulations,
            "p10Target": 115.0,
            "p50Target": 145.0,
            "p90Target": 178.0,
            "annualizedVolatilityPct": 34.0,
            "upsideProbabilityPct": 62.0,
            "hasSufficientHistory": True,
        },
    )
    with TestClient(server.app) as client:
        yield client


def test_followup_passes_recent_history_to_gemini_and_resolves_nvda():
    finley_brain.clear_finley_caches()
    captured_payloads = []

    def fake_urlopen(req, timeout=12):
        body = json.loads(req.data.decode("utf-8"))
        captured_payloads.append(body)
        if len(captured_payloads) == 1:
            # Gemini calls get_market_snapshot without specifying symbol -> should default to NVDA from memory!
            return _FakeHttpResp(
                {
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {"functionCall": {"name": "get_market_snapshot", "args": {}}}
                                ]
                            }
                        }
                    ]
                }
            )
        return _FakeHttpResp(
            {
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": "NVIDIA (NVDA) currently trades at a P/E ratio of 48.2 based on the latest fetched snapshot (quotes may be delayed)."
                                }
                            ]
                        }
                    }
                ]
            }
        )

    history = [
        {"sender": "user", "text": "What do you think, can I invest in NVDA?"},
        {"sender": "finley", "text": "Here is a grounded overview of NVIDIA Corporation (NVDA) at $138.40.", "symbol": "NVDA"},
    ]

    result = finley_brain.assist_with_finley(
        message="What about its P/E?",
        active_symbol="NIFTY",
        api_key="test-fake-gemini-key",
        model="gemini-3.6-flash",
        market_fetcher=_mock_market_data,
        forecast_fetcher=lambda sym, days: {"hasSufficientHistory": False},
        portfolio_fetcher=lambda: {"cashUSD": 100000, "cashINR": 1000000, "holdings": {}, "tradeHistory": []},
        watcher_scanner=lambda sym: {"evaluation": {"message": "ok"}},
        fallback_responder=lambda msg, sym: f"fallback {sym}",
        history=history,
        urlopen_fn=fake_urlopen,
    )

    assert result["usedFallback"] is False
    assert result["geminiCalls"] == 2
    assert result["resolvedSymbol"] == "NVDA"
    assert result["toolArgs"]["symbol"] == "NVDA"
    assert "48.2" in result["reply"]

    # Confirm Call 1 forwarded prior turns in `contents`
    first_contents = captured_payloads[0]["contents"]
    assert len(first_contents) == 3
    assert first_contents[0]["role"] == "user"
    assert "NVDA" in first_contents[0]["parts"][0]["text"]
    assert first_contents[1]["role"] == "model"
    assert first_contents[2]["parts"][0]["text"] == "What about its P/E?"


def test_followup_pe_in_rule_fallback_resolves_previously_discussed_ticker():
    finley_brain.clear_finley_caches()
    history = [
        {"sender": "user", "text": "What do you think, can I invest in NVDA?"},
        {"sender": "finley", "text": "Here is a grounded overview of NVIDIA Corporation (NVDA).", "symbol": "NVDA"},
    ]

    result = finley_brain.assist_with_finley(
        message="What about its P/E?",
        active_symbol="NIFTY",
        api_key=None,
        model="gemini-3.6-flash",
        market_fetcher=_mock_market_data,
        forecast_fetcher=lambda sym, days: {"hasSufficientHistory": False},
        portfolio_fetcher=lambda: {"cashUSD": 100000, "cashINR": 1000000, "holdings": {}, "tradeHistory": []},
        watcher_scanner=lambda sym: {"evaluation": {"message": "ok"}},
        fallback_responder=lambda msg, sym: server._build_rule_based_chat_reply(msg, sym, _mock_market_data(sym)),
        history=history,
    )

    assert result["usedFallback"] is True
    assert result["resolvedSymbol"] == "NVDA"
    assert result["screenData"]["symbol"] == "NVDA"
    assert "48.2" in result["reply"]
    assert "NVDA" in result["reply"]
    assert "22.5" not in result["reply"]


def test_chat_history_persists_across_reload_and_clears_cleanly(isolated_client, monkeypatch):
    monkeypatch.setattr(server, "get_env", lambda key, default=None: None if key == "GEMINI_API_KEY" else default)

    # Turn 1: Ask about NVDA while active ticker is NIFTY
    r1 = isolated_client.post(
        "/api/finley/assist",
        json={"message": "What do you think, can I invest in NVDA?", "symbol": "NIFTY"},
    )
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["resolvedSymbol"] == "NVDA"
    assert "NVDA" in d1["reply"]

    # Turn 2: Follow-up WITHOUT explicitly passing `history` -> server loads recent turns from DB!
    r2 = isolated_client.post(
        "/api/finley/assist",
        json={"message": "What about its P/E?", "symbol": "NIFTY"},
    )
    assert r2.status_code == 200
    d2 = r2.json()
    assert d2["resolvedSymbol"] == "NVDA"
    assert "48.2" in d2["reply"]

    # Append a local-router turn explicitly via POST /api/finley/history
    r_local = isolated_client.post(
        "/api/finley/history",
        json={"sender": "user", "text": "Buy 5 shares of it", "symbol": "NVDA"},
    )
    assert r_local.status_code == 200
    assert r_local.json()["ok"] is True

    # Simulate page reload: GET /api/finley/history returns all 5 persisted turns in chronological order
    r_hist = isolated_client.get("/api/finley/history")
    assert r_hist.status_code == 200
    hist = r_hist.json()
    assert hist["count"] == 5
    assert hist["lastSymbol"] == "NVDA"
    assert hist["messages"][0]["sender"] == "user"
    assert "NVDA" in hist["messages"][0]["text"]
    assert hist["messages"][-1]["text"] == "Buy 5 shares of it"

    # Clear history option: DELETE /api/finley/history wipes persisted messages
    r_del = isolated_client.delete("/api/finley/history")
    assert r_del.status_code == 200
    assert r_del.json()["ok"] is True
    assert r_del.json()["deleted"] == 5

    r_after = isolated_client.get("/api/finley/history")
    assert r_after.status_code == 200
    assert r_after.json()["count"] == 0
    assert r_after.json()["messages"] == []
