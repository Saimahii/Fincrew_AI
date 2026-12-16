"""
FinCrew AI — Phase B Finley Grounding & Precision Automated Tests
Verifies:
1. All numbers (price, RSI, P/E, Monte Carlo GBM, portfolio unrealized P&L) come strictly from backend tools.
2. Missing fields (P/E='N/A', empty headlines, short history) and stale timestamps (>5 min) are flagged.
3. "Should I invest in NVDA?" forces fresh data (force_refresh=True) and returns supporting points,
   opposing risks, what the data cannot tell, one question on time horizon/risk comfort, fetched time +
   delayed notice, and "not financial advice" with zero buy/sell orders.
4. Brief spokenReply vs. detailed on-screen screenData.
"""

from datetime import datetime, timedelta
import json
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import finley_brain  # noqa: E402


class _FakeHttpResp:
    def __init__(self, payload: dict):
        self._raw = json.dumps(payload).encode("utf-8")

    def read(self):
        return self._raw

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False


@pytest.fixture(autouse=True)
def _clean_caches():
    finley_brain.clear_finley_caches()


def test_audit_detects_stale_and_missing_fields():
    stale_time = (datetime.now() - timedelta(minutes=12)).isoformat()
    quality = finley_brain.audit_market_data_quality(
        {
            "numericPrice": 0.0,
            "pe": "N/A",
            "dma50": "N/A",
            "headlines": [],
            "fetchedAt": stale_time,
        },
        forecast={"hasSufficientHistory": False},
    )
    assert quality["isStale"] is True
    assert quality["dataAgeSeconds"] >= 700.0
    assert "live price" in quality["missingFields"]
    assert "P/E ratio" in quality["missingFields"]
    assert "50-DMA" in quality["missingFields"]
    assert "news headlines" in quality["missingFields"]
    assert "Monte Carlo forecast" in quality["missingFields"]
    assert "delayed" in quality["delayNotice"].lower()


def test_backend_portfolio_pnl_calculated_accurately():
    raw_portfolio = {
        "cashUSD": 95000.0,
        "cashINR": 1000000.0,
        "holdings": {
            "NVDA": {"symbol": "NVDA", "name": "NVIDIA", "qty": 10, "avgPrice": 120.0, "currency": "$"},
            "RELIANCE": {"symbol": "RELIANCE", "name": "Reliance", "qty": 5, "avgPrice": 3000.0, "currency": "₹"},
        },
        "tradeHistory": [{"id": 1}, {"id": 2}],
    }

    def fake_market(sym, force_refresh=False):
        return {"numericPrice": 135.0} if sym == "NVDA" else {"numericPrice": 2900.0}

    enriched = finley_brain.enrich_portfolio_with_pnl(raw_portfolio, market_fetcher=fake_market)
    assert enriched["holdings"]["NVDA"]["unrealizedPnL"] == 150.0
    assert enriched["holdings"]["NVDA"]["unrealizedPct"] == 12.5
    assert enriched["holdings"]["RELIANCE"]["unrealizedPnL"] == -500.0
    assert enriched["totalUsdUnrealizedPnL"] == 150.0
    assert enriched["totalInrUnrealizedPnL"] == -500.0
    assert enriched["tradeCount"] == 2


def test_should_i_invest_forces_fresh_data_and_follows_full_playbook_in_fallback():
    captured_refresh = {"called": False, "sym": None}

    def fake_market(sym, force_refresh=False):
        captured_refresh["called"] = force_refresh
        captured_refresh["sym"] = sym
        return {
            "symbol": sym,
            "name": "NVIDIA Corporation",
            "price": "$128.45",
            "numericPrice": 128.45,
            "change": "+3.10%",
            "rsi": "64.5",
            "dma50": "$119.30",
            "pe": "48.2",
            "marketCap": "$3.16T",
            "sentiment": 79,
            "confidence": 96.4,
            "headlines": ["Enterprise AI chip demand expands"],
            "bullPoints": ["Structural uptrend above 50-DMA with strong AI moat."],
            "bearPoints": ["Elevated P/E of 48.2 creates multiple compression risk.", "Near 6-month high resistance."],
            "thesis": "Balanced constructive outlook.",
            "fetchedAt": datetime.now().isoformat(),
        }

    def fake_forecast(sym, days):
        return {
            "hasSufficientHistory": True,
            "horizonDays": days,
            "simulations": 500,
            "p10Target": 108.5,
            "p50Target": 136.2,
            "p90Target": 168.4,
            "annualizedVolatilityPct": 41.2,
            "upsideProbabilityPct": 61.5,
        }

    res = finley_brain.assist_with_finley(
        message="What do you think, can I invest in NVDA?",
        active_symbol="NIFTY",
        api_key=None,
        model="gemini-3.6-flash",
        market_fetcher=fake_market,
        forecast_fetcher=fake_forecast,
        portfolio_fetcher=lambda: {"cashUSD": 100000, "cashINR": 1000000, "holdings": {}, "tradeHistory": []},
        watcher_scanner=lambda _s: {},
        fallback_responder=lambda _m, _s: "generic",
    )

    assert captured_refresh["sym"] == "NVDA"
    assert captured_refresh["called"] is True
    assert res["requiresConfirmation"] is False
    assert res["pendingAction"] is None
    assert res["clientAction"] is None

    lower_reply = res["reply"].lower()
    assert "$128.45" in res["reply"]
    assert "48.2" in res["reply"]
    assert "what supports it" in lower_reply
    assert "what argues against it" in lower_reply
    assert "what the data cannot tell" in lower_reply
    assert "time horizon" in lower_reply
    assert "risk comfort" in lower_reply
    assert "not financial advice" in lower_reply
    assert "delayed" in lower_reply

    # Concise spoken reply vs detailed screenData
    assert len(res["spokenReply"]) < len(res["reply"])
    assert res["screenData"]["symbol"] == "NVDA"
    assert res["screenData"]["forecast"]["p50Target"] == 136.2
    assert res["screenData"]["isStale"] is False


def test_gemini_dossier_tool_passes_exact_backend_numbers_and_freshness_to_model():
    captured_tool_response = {}
    calls = {"n": 0}

    def fake_urlopen(req, timeout=12):
        calls["n"] += 1
        body = json.loads(req.data.decode("utf-8"))
        if calls["n"] == 1:
            return _FakeHttpResp({
                "candidates": [{
                    "content": {
                        "parts": [{"functionCall": {"name": "get_investment_dossier", "args": {"symbol": "RELIANCE"}}}]
                    }
                }]
            })
        # Capture Call 2 functionResponse sent to Gemini
        captured_tool_response["payload"] = body["contents"][2]["parts"][0]["functionResponse"]["response"]["result"]
        return _FakeHttpResp({
            "candidates": [{
                "content": {
                    "parts": [{
                        "text": "Reliance trades at ₹2,985.60 (RSI 54.2, P/E 26.4, fetched live; quotes may be delayed). This is educational analysis, not financial advice. What is your time horizon and risk comfort?"
                    }]
                }
            }]
        })

    res = finley_brain.assist_with_finley(
        message="Should I invest in RELIANCE?",
        active_symbol="RELIANCE",
        api_key="fake-key",
        model="gemini-3.6-flash",
        market_fetcher=lambda sym, force_refresh=False: {
            "symbol": sym,
            "name": "Reliance Industries Ltd.",
            "price": "₹2,985.60",
            "numericPrice": 2985.60,
            "change": "+1.12%",
            "rsi": "54.2",
            "dma50": "₹2,910.00",
            "pe": "26.4",
            "marketCap": "₹20.2T",
            "sentiment": 74,
            "confidence": 96.4,
            "headlines": ["Jio 5G monetization expands"],
            "bullPoints": ["Strong telecom and retail growth."],
            "bearPoints": ["Capex intensity and refining spread sensitivity."],
            "thesis": "Constructive long-term outlook.",
            "fetchedAt": datetime.now().isoformat(),
        },
        forecast_fetcher=lambda sym, days: {
            "hasSufficientHistory": True,
            "horizonDays": days,
            "simulations": 500,
            "p10Target": 2720.0,
            "p50Target": 3110.0,
            "p90Target": 3480.0,
            "annualizedVolatilityPct": 22.5,
            "upsideProbabilityPct": 59.0,
        },
        portfolio_fetcher=lambda: {
            "cashUSD": 100000.0,
            "cashINR": 970144.0,
            "holdings": {"RELIANCE": {"symbol": "RELIANCE", "qty": 10, "avgPrice": 2900.0, "currency": "₹"}},
            "tradeHistory": [{"id": 1}],
        },
        watcher_scanner=lambda _s: {},
        fallback_responder=lambda _m, _s: "fallback",
        urlopen_fn=fake_urlopen,
    )

    assert calls["n"] == 2
    assert res["usedFallback"] is False
    assert res["toolUsed"] == "get_investment_dossier"
    tool_res = captured_tool_response["payload"]
    assert tool_res["price"] == "₹2,985.60"
    assert tool_res["pe"] == "26.4"
    assert tool_res["forecast"]["p50Target"] == 3110.0
    assert tool_res["portfolio"]["totalInrUnrealizedPnL"] == 856.0
    assert "₹2,985.60" in res["reply"]
    assert res["screenData"]["portfolio"]["totalInrUnrealizedPnL"] == 856.0
