"""
FinCrew AI — Finley Unified Brain (Phases A & B)
Phase A: One brain for voice & chat, dynamic ticker resolver, validated tool registry,
         <=2 Gemini calls, 30s cache, HTTP 429 handling, structured logging.
Phase B: Strictly grounded answers using backend-only calculations (including portfolio
         unrealized P&L & Monte Carlo GBM), freshness/delay/staleness/missing-data audit,
         structured investment-evaluation playbook, and separate brief spokenReply vs.
         detailed on-screen screenData.
"""

from datetime import datetime
import inspect
import json
import logging
import re
import time
from typing import Any, Callable, Dict, List, Optional, Tuple
import urllib.error
import urllib.parse
import urllib.request

logger = logging.getLogger("fincrew.finley_brain")

TICKER_RE = re.compile(r"^[A-Z0-9.\-^]{1,15}$")
ALLOWED_VIEWS = {"3d", "phase1", "phase2", "phase3", "charts", "trade", "architecture"}
ALLOWED_EXPORT_FORMATS = {"pdf", "markdown", "html"}
ALLOWED_WATCHER_ACTIONS = {"scan", "open", "start", "stop", "simulate_shock"}
STALE_DATA_THRESHOLD_SECONDS = 300.0  # 5 minutes
DELAY_NOTICE = "Yahoo Finance quotes may be delayed by up to 15 minutes."

INVESTMENT_EVAL_RE = re.compile(
    r"\b(should i invest|can i invest|worth investing|worth buying|good investment|good buy|should i buy|invest in)\b",
    re.IGNORECASE,
)

# Unambiguous instant aliases (common single-company or benchmark names)
EXACT_ALIASES: Dict[str, Tuple[str, str, str]] = {
    "nifty": ("NIFTY", "NIFTY 50 Index (India)", "NSE"),
    "nifty 50": ("NIFTY", "NIFTY 50 Index (India)", "NSE"),
    "nifty50": ("NIFTY", "NIFTY 50 Index (India)", "NSE"),
    "banknifty": ("BANKNIFTY", "NIFTY Bank Index (India)", "NSE"),
    "bank nifty": ("BANKNIFTY", "NIFTY Bank Index (India)", "NSE"),
    "reliance": ("RELIANCE", "Reliance Industries Ltd.", "NSE"),
    "reliance industries": ("RELIANCE", "Reliance Industries Ltd.", "NSE"),
    "tcs": ("TCS", "Tata Consultancy Services", "NSE"),
    "tata consultancy": ("TCS", "Tata Consultancy Services", "NSE"),
    "infosys": ("INFY", "Infosys Limited", "NSE"),
    "infy": ("INFY", "Infosys Limited", "NSE"),
    "hdfc bank": ("HDFCBANK", "HDFC Bank Limited", "NSE"),
    "hdfcbank": ("HDFCBANK", "HDFC Bank Limited", "NSE"),
    "tata motors": ("TATAMOTORS", "Tata Motors Limited", "NSE"),
    "nvidia": ("NVDA", "NVIDIA Corporation", "NASDAQ"),
    "nvda": ("NVDA", "NVIDIA Corporation", "NASDAQ"),
    "tesla": ("TSLA", "Tesla, Inc.", "NASDAQ"),
    "tsla": ("TSLA", "Tesla, Inc.", "NASDAQ"),
    "apple": ("AAPL", "Apple Inc.", "NASDAQ"),
    "aapl": ("AAPL", "Apple Inc.", "NASDAQ"),
    "microsoft": ("MSFT", "Microsoft Corporation", "NASDAQ"),
    "msft": ("MSFT", "Microsoft Corporation", "NASDAQ"),
    "bitcoin": ("BTC", "Bitcoin USD", "CRYPTO"),
    "btc": ("BTC", "Bitcoin USD", "CRYPTO"),
    "ethereum": ("ETH", "Ethereum USD", "CRYPTO"),
    "eth": ("ETH", "Ethereum USD", "CRYPTO"),
    "solana": ("SOL", "Solana USD", "CRYPTO"),
    "sol": ("SOL", "Solana USD", "CRYPTO"),
}

# TTL caches (stdlib monotonic time)
_ticker_resolve_cache: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_assist_response_cache: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_unhealthy_gemini_models: Dict[str, float] = {}
TICKER_CACHE_TTL = 300.0
ASSIST_CACHE_TTL = 30.0
MODEL_COOLDOWN_SECONDS = 300.0

# Gemini-only resilient failover order when the configured model returns 503/404/timeout
GEMINI_RESILIENT_MODELS: Tuple[str, ...] = (
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.6-flash",
)


def clear_finley_caches() -> None:
    _ticker_resolve_cache.clear()
    _assist_response_cache.clear()
    _unhealthy_gemini_models.clear()


def _invoke_market_fetcher(
    market_fetcher: Callable[..., Dict[str, Any]],
    symbol: str,
    force_refresh: bool = False,
) -> Dict[str, Any]:
    """Calls market_fetcher with `force_refresh` if accepted, else 1-arg fallback."""
    try:
        sig = inspect.signature(market_fetcher)
        if "force_refresh" in sig.parameters or any(
            p.kind == inspect.Parameter.VAR_KEYWORD for p in sig.parameters.values()
        ):
            return market_fetcher(symbol, force_refresh=force_refresh)
    except (TypeError, ValueError):
        pass
    return market_fetcher(symbol)


def audit_market_data_quality(
    market_data: Dict[str, Any],
    forecast: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Computes exact data freshness, staleness (> 5 min), and missing-field audit
    strictly from verified backend fields (never guessed).
    """
    fetched_raw = market_data.get("fetchedAt")
    fetched_label = "unknown time"
    age_seconds: Optional[float] = None
    is_stale = False

    if fetched_raw:
        try:
            dt = datetime.fromisoformat(str(fetched_raw).replace("Z", "+00:00"))
            now_ref = datetime.now(dt.tzinfo) if dt.tzinfo else datetime.now()
            age_seconds = max(0.0, round((now_ref - dt).total_seconds(), 1))
            is_stale = age_seconds > STALE_DATA_THRESHOLD_SECONDS
            fetched_label = dt.strftime("%Y-%m-%d %H:%M:%S")
        except Exception:
            fetched_label = str(fetched_raw)
    else:
        is_stale = True

    missing_fields: List[str] = []
    num_price = market_data.get("numericPrice")
    if num_price is None or float(num_price) <= 0:
        missing_fields.append("live price")
    if str(market_data.get("pe") or "N/A").upper() in ("N/A", "", "NONE"):
        missing_fields.append("P/E ratio")
    if str(market_data.get("dma50") or "N/A").upper() in ("N/A", "", "NONE"):
        missing_fields.append("50-DMA")
    if not (market_data.get("headlines") or []):
        missing_fields.append("news headlines")
    if forecast is not None and not forecast.get("hasSufficientHistory", False):
        missing_fields.append("Monte Carlo forecast")

    return {
        "fetchedAt": fetched_raw,
        "fetchedLabel": fetched_label,
        "dataAgeSeconds": age_seconds,
        "isStale": is_stale,
        "missingFields": missing_fields,
        "delayNotice": DELAY_NOTICE,
    }


def enrich_portfolio_with_pnl(
    portfolio: Dict[str, Any],
    market_fetcher: Optional[Callable[..., Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Computes exact marked-to-market unrealized P&L per holding on the backend
    so Gemini never performs arithmetic itself.
    """
    holdings = portfolio.get("holdings") or {}
    enriched_holdings: Dict[str, Dict[str, Any]] = {}
    usd_pnl_total = 0.0
    inr_pnl_total = 0.0

    for sym, h in holdings.items():
        qty = float(h.get("qty") or 0.0)
        avg_price = float(h.get("avgPrice") or 0.0)
        currency = h.get("currency") or "$"
        live_price = avg_price
        price_verified = False

        if market_fetcher is not None:
            try:
                quote = _invoke_market_fetcher(market_fetcher, sym, force_refresh=False)
                q_price = float(quote.get("numericPrice") or 0.0)
                if q_price > 0:
                    live_price = q_price
                    price_verified = True
            except Exception:
                pass

        cost_basis = round(avg_price * qty, 2)
        market_value = round(live_price * qty, 2)
        unrealized_pnl = round(market_value - cost_basis, 2)
        unrealized_pct = round((unrealized_pnl / cost_basis) * 100.0, 2) if cost_basis > 0 else 0.0

        if currency == "₹":
            inr_pnl_total = round(inr_pnl_total + unrealized_pnl, 2)
        else:
            usd_pnl_total = round(usd_pnl_total + unrealized_pnl, 2)

        enriched_holdings[sym] = {
            **h,
            "livePrice": round(live_price, 2),
            "costBasis": cost_basis,
            "marketValue": market_value,
            "unrealizedPnL": unrealized_pnl,
            "unrealizedPct": unrealized_pct,
            "priceVerified": price_verified,
        }

    return {
        "cashUSD": round(float(portfolio.get("cashUSD") or 0.0), 2),
        "cashINR": round(float(portfolio.get("cashINR") or 0.0), 2),
        "holdings": enriched_holdings,
        "openPositions": len(enriched_holdings),
        "tradeCount": len(portfolio.get("tradeHistory") or []),
        "totalUsdUnrealizedPnL": usd_pnl_total,
        "totalInrUnrealizedPnL": inr_pnl_total,
    }


def _build_screen_data(
    market_data: Dict[str, Any],
    quality: Dict[str, Any],
    forecast: Optional[Dict[str, Any]] = None,
    portfolio_summary: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    fc_compact = None
    if forecast and forecast.get("hasSufficientHistory"):
        fc_compact = {
            "horizonDays": forecast.get("horizonDays"),
            "simulations": forecast.get("simulations"),
            "p10Target": forecast.get("p10Target"),
            "p50Target": forecast.get("p50Target"),
            "p90Target": forecast.get("p90Target"),
            "annualizedVolatilityPct": forecast.get("annualizedVolatilityPct"),
            "upsideProbabilityPct": forecast.get("upsideProbabilityPct"),
        }

    return {
        "symbol": market_data.get("symbol"),
        "name": market_data.get("name"),
        "price": market_data.get("price"),
        "change": market_data.get("change"),
        "rsi": market_data.get("rsi"),
        "dma50": market_data.get("dma50"),
        "pe": market_data.get("pe"),
        "marketCap": market_data.get("marketCap"),
        "sentiment": market_data.get("sentiment"),
        "confidence": market_data.get("confidence"),
        "forecast": fc_compact,
        "portfolio": portfolio_summary,
        "fetchedAt": quality["fetchedAt"],
        "fetchedLabel": quality["fetchedLabel"],
        "isStale": quality["isStale"],
        "missingFields": quality["missingFields"],
        "delayNotice": quality["delayNotice"],
    }


def _clean_for_speech(text: str) -> str:
    """
    Strips markdown syntax, URLs, and trailing on-screen metadata tails
    (e.g. '(Data fetched: ...; quotes may be delayed.) Missing: P/E ratio.')
    so Finley's spoken voice stops cleanly at the end of the human explanation.
    """
    cleaned = text or ""
    # Remove trailing metadata block already displayed in the on-screen verified card
    cleaned = re.sub(r"\s*\(Data fetched:[^)]*\)\s*", " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*Note:\s*snapshot may be stale\.?\s*", " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*Missing:\s*[^.!?]+\.?\s*$", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"[`*_#]+", "", cleaned)
    cleaned = re.sub(r"https?://\S+", "", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def _make_spoken_summary(
    full_reply: str,
    screen_data: Optional[Dict[str, Any]],
    is_invest_eval: bool = False,
) -> str:
    """Produces a complete, natural spoken reply without cutting off mid-explanation."""
    if not full_reply:
        return ""
    if is_invest_eval and screen_data and screen_data.get("symbol"):
        sym = screen_data["symbol"]
        price = screen_data.get("price", "its current price")
        stale_note = " Note that some data is stale or missing—check the on-screen card." if (screen_data.get("isStale") or screen_data.get("missingFields")) else ""
        # Speak a complete, natural summary covering key points without chopping off mid-thought
        cleaned_eval = _clean_for_speech(full_reply)
        if len(cleaned_eval) <= 650:
            return cleaned_eval
        return (
            f"I pulled fresh data for {sym}, trading at {price}, and placed the full metrics on your screen.{stale_note} "
            f"There are clear upside drivers as well as valuation and macro risks, and remember this is educational analysis, not financial advice. "
            f"Before going deeper, what is your time horizon and how comfortable are you with short-term volatility?"
        )

    # Speak the complete explanation cleanly in full natural sentences (never chop at 260 chars with '...')
    cleaned = _clean_for_speech(full_reply)
    if len(cleaned) <= 1200:
        return cleaned

    sentences = re.findall(r"[^.!?]+[.!?]+|[^.!?]+$", cleaned)
    assembled: List[str] = []
    total_len = 0
    for s in sentences:
        part = s.strip()
        if not part:
            continue
        if assembled and (total_len + len(part) + 1) > 1200:
            break
        assembled.append(part)
        total_len += len(part) + 1
    return " ".join(assembled).strip() or cleaned[:1200]


PRONOUN_FOLLOWUP_RE = re.compile(
    r"\b(it|its|it's|that stock|that company|this stock|this company|same stock|same asset|the stock|the company)\b",
    re.IGNORECASE,
)
SHORT_METRIC_FOLLOWUP_RE = re.compile(
    r"^\s*(?:what about|how about|and|also|what's|whats|show)\s+(?:its\s+|the\s+)?(?:p/e|pe|rsi|50[\s-]?dma|dma|market cap|valuation|risks?|bull|bear|price|headlines?|news|forecast|sentiment)\b",
    re.IGNORECASE,
)

# Common uppercase acronyms/words that should NOT be mistaken for stock tickers in free-form prose
_NON_TICKER_WORDS = {
    "PE", "P/E", "RSI", "DMA", "EPS", "USD", "INR", "AI", "ETF", "IPO", "GDP",
    "FED", "RBI", "SEBI", "SEC", "PDF", "HTML", "API", "FAQ", "BUY", "SELL",
    "HOLD", "WHAT", "WHY", "HOW", "CAN", "SHOULD", "IS", "ARE", "THE", "AND",
    "FOR", "ITS", "IT", "THIS", "THAT", "NOT", "YES", "NO", "OK", "HEY", "HI",
    "FINLEY", "FINCREW", "BULL", "BEAR", "RISK", "NEWS", "PRICE", "CHART",
}


def _sanitize_history_turns(
    history: Optional[List[Dict[str, Any]]],
    max_turns: int = 10,
) -> List[Dict[str, Any]]:
    """Normalizes and trims recent conversation turns for multi-turn memory."""
    if not history or not isinstance(history, list):
        return []
    cleaned: List[Dict[str, Any]] = []
    for item in history[-max_turns:]:
        if not isinstance(item, dict):
            continue
        raw_role = str(item.get("role") or item.get("sender") or "").lower().strip()
        role = "model" if raw_role in ("finley", "model", "assistant", "bot") else "user"
        raw_text = str(item.get("text") or item.get("content") or "").strip()
        if not raw_text:
            continue
        sym_hint = item.get("symbol")
        if not sym_hint and isinstance(item.get("screenData"), dict):
            sym_hint = item["screenData"].get("symbol")
        cleaned.append(
            {
                "role": role,
                "text": raw_text[:800],
                "symbol": str(sym_hint).upper().strip() if sym_hint else None,
            }
        )
    return cleaned


def _extract_symbol_from_text(
    text: str,
    search_fetcher: Optional[Callable[[str], List[Dict[str, Any]]]] = None,
) -> Optional[str]:
    """Finds an explicit company name or ticker mentioned in a single message."""
    if not text:
        return None

    # 1. Parenthesized ticker e.g. "NVIDIA Corporation (NVDA)"
    paren_matches = re.findall(r"\(([A-Z0-9.\-^]{1,15})\)", text)
    for m in reversed(paren_matches):
        if m not in _NON_TICKER_WORDS and TICKER_RE.match(m):
            return m

    # 2. Known company/ticker aliases (longest phrase first to avoid partial hits)
    lower = text.lower()
    for alias in sorted(EXACT_ALIASES.keys(), key=len, reverse=True):
        if re.search(rf"\b{re.escape(alias)}\b", lower):
            return EXACT_ALIASES[alias][0]

    # 3. Prepositional phrase e.g. "invest in NVDA", "about MSFT", "buy AAPL"
    match = re.search(r"\b(?:invest in|buy|sell|about|for|of)\s+([A-Za-z0-9.\-^ ]{1,30})", text, re.IGNORECASE)
    if match:
        candidate = re.split(r"[?,!.;:]|\b(?:right now|today|now|for|please|shares?)\b", match.group(1), maxsplit=1)[0].strip()
        cand_lower = candidate.lower()
        first_word = cand_lower.split()[0] if cand_lower else ""
        if (
            candidate
            and first_word not in ("it", "its", "it's", "this", "that", "the", "a", "an", "my", "our", "your", "p/e", "pe", "rsi", "dma", "risk", "risks", "price", "valuation", "news", "headlines")
            and cand_lower not in ("stocks", "the market", "the stock", "this stock", "that stock")
            and candidate.upper() not in _NON_TICKER_WORDS
        ):
            resolved = resolve_ticker_query(candidate, search_fetcher=search_fetcher)
            if resolved.get("status") == "resolved" and resolved.get("symbol"):
                return resolved["symbol"]

    return None


def _infer_last_discussed_symbol(
    history: List[Dict[str, Any]],
    last_symbol: Optional[str] = None,
    search_fetcher: Optional[Callable[[str], List[Dict[str, Any]]]] = None,
) -> Optional[str]:
    """Determines the most recently discussed ticker from explicit hint or recent turns."""
    # Prefer the most recent explicit symbol found in history turns first, falling back to last_symbol
    for turn in reversed(history):
        turn_sym = turn.get("symbol")
        if turn_sym and turn_sym not in _NON_TICKER_WORDS and TICKER_RE.match(turn_sym):
            return turn_sym
        found = _extract_symbol_from_text(turn.get("text", ""), search_fetcher=search_fetcher)
        if found:
            return found

    if last_symbol:
        ls = str(last_symbol).upper().strip()
        if ls and ls not in _NON_TICKER_WORDS and TICKER_RE.match(ls):
            return ls
    return None


def _resolve_effective_symbol(
    clean_msg: str,
    active_symbol: str,
    history: List[Dict[str, Any]],
    last_symbol: Optional[str] = None,
    search_fetcher: Optional[Callable[[str], List[Dict[str, Any]]]] = None,
) -> str:
    """
    Resolves which ticker the current message is actually about:
    1) Explicit ticker/company named in the message itself (e.g., 'Should I invest in NVDA?')
    2) Pronoun / follow-up reference ('What about its P/E?') -> most recently discussed ticker
    3) Otherwise falls back to active_symbol.
    """
    explicit = _extract_symbol_from_text(clean_msg, search_fetcher=search_fetcher)
    if explicit:
        return explicit

    if PRONOUN_FOLLOWUP_RE.search(clean_msg) or SHORT_METRIC_FOLLOWUP_RE.search(clean_msg):
        discussed = _infer_last_discussed_symbol(history, last_symbol=last_symbol, search_fetcher=search_fetcher)
        if discussed:
            return discussed

    return active_symbol


def _extract_symbol_from_eval_message(
    msg: str,
    default_symbol: str,
    search_fetcher: Optional[Callable[[str], List[Dict[str, Any]]]] = None,
) -> str:
    """Extracts a target ticker/company name from e.g. 'Should I invest in NVDA?'."""
    found = _extract_symbol_from_text(msg, search_fetcher=search_fetcher)
    return found or default_symbol


def _build_investment_evaluation_fallback(
    market_data: Dict[str, Any],
    forecast: Optional[Dict[str, Any]],
    quality: Dict[str, Any],
) -> str:
    """
    Deterministic Phase B investment-evaluation response used when Gemini is unavailable.
    Strictly covers all required sections without inventing numbers or giving buy/sell orders.
    """
    sym = market_data.get("symbol", "ASSET")
    name = market_data.get("name", sym)
    price = market_data.get("price", "N/A")
    change = market_data.get("change", "+0.00%")
    rsi = market_data.get("rsi", "N/A")
    dma50 = market_data.get("dma50", "N/A")
    pe = market_data.get("pe", "N/A")
    bull_pts = market_data.get("bullPoints") or ["Trend and institutional participation data reviewed."]
    bear_pts = market_data.get("bearPoints") or ["Valuation and macroeconomic volatility remain key risks."]

    notes: List[str] = [f"Fresh snapshot fetched at {quality['fetchedLabel']} ({quality['delayNotice']})"]
    if quality["isStale"]:
        notes.append("Warning: This market snapshot appears stale (>5 minutes old).")
    if quality["missingFields"]:
        notes.append(f"Missing data noted: {', '.join(quality['missingFields'])}.")

    fc_line = ""
    if forecast and forecast.get("hasSufficientHistory"):
        fc_line = (
            f" Over {forecast['horizonDays']} trading days ({forecast['simulations']} Monte Carlo paths), "
            f"modeled percentiles span P10 {forecast['p10Target']} to P90 {forecast['p90Target']} "
            f"(P50 median {forecast['p50Target']}, annualized volatility {forecast['annualizedVolatilityPct']}%)."
        )

    return (
        f"Here is a grounded overview of {name} ({sym}) at {price} ({change}), RSI {rsi}, 50-DMA {dma50}, P/E {pe}. "
        f"{' '.join(notes)} "
        f"What supports it: {bull_pts[0]}{fc_line} "
        f"What argues against it & main risks: {bear_pts[0]} Also watch: {bear_pts[1] if len(bear_pts) > 1 else bear_pts[0]} "
        f"What the data cannot tell: future earnings surprises, unannounced regulatory or macroeconomic shocks, management changes, or your personal liquidity and tax needs—so no outcome is guaranteed. "
        f"This is educational analysis, not financial advice, and I will not place any buy or sell order without your explicit instruction and confirmation. "
        f"To frame this better for you, what is your target time horizon and risk comfort level?"
    )


def _default_yahoo_search(query: str) -> List[Dict[str, Any]]:
    encoded = urllib.parse.quote(query)
    url = f"https://query1.finance.yahoo.com/v1/finance/search?q={encoded}&quotesCount=6&newsCount=0"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (FinCrewAI)"})
    with urllib.request.urlopen(req, timeout=5) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return data.get("quotes") or []


def resolve_ticker_query(
    query: str,
    search_fetcher: Optional[Callable[[str], List[Dict[str, Any]]]] = None,
) -> Dict[str, Any]:
    """
    Dynamically resolves a company name or symbol into a verified ticker.
    Returns status='resolved', 'ambiguous', or 'not_found'.
    """
    raw = (query or "").strip()
    if not raw:
        return {"status": "not_found", "query": raw, "candidates": [], "message": "Please provide a company name or ticker symbol."}

    lower = re.sub(r"\s+", " ", raw.lower()).strip()
    now = time.monotonic()

    if search_fetcher is None and lower in _ticker_resolve_cache:
        ts, cached = _ticker_resolve_cache[lower]
        if (now - ts) < TICKER_CACHE_TTL:
            return cached

    if lower in EXACT_ALIASES:
        sym, name, exch = EXACT_ALIASES[lower]
        result = {
            "status": "resolved",
            "query": raw,
            "symbol": sym,
            "name": name,
            "exchange": exch,
            "candidates": [{"symbol": sym, "name": name, "exchange": exch}],
        }
        if search_fetcher is None:
            _ticker_resolve_cache[lower] = (now, result)
        return result

    upper = raw.upper()
    if ("." in upper or "-" in upper or upper.startswith("^")) and TICKER_RE.match(upper):
        result = {
            "status": "resolved",
            "query": raw,
            "symbol": upper,
            "name": upper,
            "exchange": "NSE" if upper.endswith(".NS") or upper.startswith("^NSE") else "MARKET",
            "candidates": [{"symbol": upper, "name": upper, "exchange": "MARKET"}],
        }
        if search_fetcher is None:
            _ticker_resolve_cache[lower] = (now, result)
        return result

    fetcher = search_fetcher or _default_yahoo_search
    quotes: List[Dict[str, Any]] = []
    try:
        quotes = fetcher(raw) or []
    except Exception as exc:
        logger.warning("Dynamic ticker search failed for '%s': %s", raw, exc)
        if raw == upper and 1 <= len(upper) <= 6 and upper.isalpha():
            return {
                "status": "resolved",
                "query": raw,
                "symbol": upper,
                "name": f"{upper} Asset",
                "exchange": "MARKET",
                "candidates": [{"symbol": upper, "name": f"{upper} Asset", "exchange": "MARKET"}],
            }
        return {
            "status": "not_found",
            "query": raw,
            "candidates": [],
            "message": f"Could not look up '{raw}' right now. Try entering its exact ticker symbol (e.g., MSFT, WIPRO.NS).",
        }

    valid_types = {"EQUITY", "ETF", "INDEX", "CRYPTOCURRENCY", "MUTUALFUND"}
    candidates: List[Dict[str, Any]] = []
    seen_symbols = set()
    for q in quotes:
        sym = str(q.get("symbol") or "").upper().strip()
        qtype = str(q.get("quoteType") or "EQUITY").upper()
        if not sym or sym in seen_symbols or not TICKER_RE.match(sym):
            continue
        if qtype and qtype not in valid_types:
            continue
        seen_symbols.add(sym)
        candidates.append({
            "symbol": sym,
            "name": str(q.get("shortname") or q.get("longname") or sym),
            "exchange": str(q.get("exchDisp") or q.get("exchange") or "MARKET"),
            "quoteType": qtype,
        })
        if len(candidates) >= 4:
            break

    if not candidates:
        return {
            "status": "not_found",
            "query": raw,
            "candidates": [],
            "message": f"No matching stock, index, or crypto symbol found for '{raw}'.",
        }

    for c in candidates:
        base_sym = c["symbol"].split(".")[0]
        if c["symbol"] == upper or base_sym == upper:
            result = {
                "status": "resolved",
                "query": raw,
                "symbol": c["symbol"],
                "name": c["name"],
                "exchange": c["exchange"],
                "candidates": candidates,
            }
            if search_fetcher is None:
                _ticker_resolve_cache[lower] = (now, result)
            return result

    if len(candidates) == 1:
        top = candidates[0]
        result = {
            "status": "resolved",
            "query": raw,
            "symbol": top["symbol"],
            "name": top["name"],
            "exchange": top["exchange"],
            "candidates": candidates,
        }
        if search_fetcher is None:
            _ticker_resolve_cache[lower] = (now, result)
        return result

    corp_suffixes = {"limited", "ltd", "inc", "corp", "corporation", "co", "company", "plc", "holdings", "group"}

    def _norm_company(cname: str) -> str:
        words = [w for w in re.findall(r"[a-z0-9]+", cname.lower()) if w not in corp_suffixes]
        return " ".join(words)

    same_company = (
        candidates[0]["symbol"].split(".")[0] == candidates[1]["symbol"].split(".")[0]
        or _norm_company(candidates[0]["name"]) == _norm_company(candidates[1]["name"])
    )
    exact_name_match = candidates[0]["name"].lower().startswith(lower) and not candidates[1]["name"].lower().startswith(lower)

    if exact_name_match or same_company:
        top = candidates[0]
        result = {
            "status": "resolved",
            "query": raw,
            "symbol": top["symbol"],
            "name": top["name"],
            "exchange": top["exchange"],
            "candidates": candidates,
        }
    else:
        options_str = ", ".join(f"{c['name']} ({c['symbol']})" for c in candidates[:3])
        result = {
            "status": "ambiguous",
            "query": raw,
            "candidates": candidates[:4],
            "message": f"Multiple matches found for '{raw}': {options_str}. Which one would you like?",
        }

    if search_fetcher is None:
        _ticker_resolve_cache[lower] = (now, result)
    return result


# ==============================================================================
# GEMINI FUNCTION CALLING DECLARATIONS (VALIDATED TOOL REGISTRY)
# ==============================================================================

GEMINI_TOOL_DECLARATIONS: List[Dict[str, Any]] = [
    {
        "name": "get_investment_dossier",
        "description": "Fetch a complete FRESH investment dossier for an asset: live price, change, RSI, 50-DMA, P/E, market cap, headlines, sentiment, bull/bear points, 90-day Monte Carlo GBM forecast, portfolio holdings & P&L, fetched timestamp, staleness, and missing fields. ALWAYS call this when asked 'Should I invest in X?' or for a full analysis.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "symbol": {"type": "STRING", "description": "Ticker symbol such as NVDA, NIFTY, RELIANCE, AAPL, MSFT, BTC."},
            },
            "required": ["symbol"],
        },
    },
    {
        "name": "get_market_snapshot",
        "description": "Fetch verified live price, daily change, 14-day RSI, 50-DMA, P/E ratio, market cap, live headlines, sentiment, bull/bear points, veracity confidence, and freshness audit for a ticker.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "symbol": {"type": "STRING", "description": "Ticker symbol such as NVDA, NIFTY, RELIANCE, AAPL, MSFT, BTC."},
            },
            "required": ["symbol"],
        },
    },
    {
        "name": "get_forecast",
        "description": "Run the backend NumPy Monte Carlo Geometric Brownian Motion forecast to get P10 Bear, P50 Median, P90 Bull targets, annualized volatility, and upside probability.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "symbol": {"type": "STRING", "description": "Ticker symbol."},
                "days": {"type": "INTEGER", "description": "Forecast horizon in trading days (5 to 252, default 90)."},
            },
            "required": ["symbol"],
        },
    },
    {
        "name": "get_portfolio_summary",
        "description": "Read the user's simulated paper trading wallet balances (USD and INR), open holdings, and backend-calculated unrealized P&L.",
        "parameters": {"type": "OBJECT", "properties": {}},
    },
    {
        "name": "resolve_ticker",
        "description": "Resolve a company name (such as 'Microsoft', 'Wipro', 'Tata', 'Google') into an exact ticker symbol or check for ambiguity.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "query": {"type": "STRING", "description": "Company name or partial ticker."},
            },
            "required": ["query"],
        },
    },
    {
        "name": "navigate_ui",
        "description": "Navigate the FinCrew AI application to a specific tab/view.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "view": {
                    "type": "STRING",
                    "description": "One of: 3d, phase1, phase2, phase3, charts, trade, architecture.",
                },
            },
            "required": ["view"],
        },
    },
    {
        "name": "switch_asset",
        "description": "Switch the active FinCrew AI asset to another stock, index, or crypto ticker.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "symbol": {"type": "STRING", "description": "Validated ticker symbol."},
            },
            "required": ["symbol"],
        },
    },
    {
        "name": "run_pipeline",
        "description": "Run the full 4-phase autonomous multi-agent pipeline for a ticker.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "symbol": {"type": "STRING", "description": "Ticker symbol to analyze."},
            },
            "required": ["symbol"],
        },
    },
    {
        "name": "start_debate",
        "description": "Open the Phase 2 Debate Arena and start the live Bull vs. Bear debate for a ticker.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "symbol": {"type": "STRING", "description": "Ticker symbol to debate."},
            },
            "required": ["symbol"],
        },
    },
    {
        "name": "prepare_paper_trade",
        "description": "Prepare a simulated paper trade (BUY or SELL) for explicit user confirmation. NEVER executes without user confirmation.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "side": {"type": "STRING", "description": "BUY or SELL."},
                "quantity": {"type": "NUMBER", "description": "Positive quantity of shares or units."},
                "symbol": {"type": "STRING", "description": "Ticker symbol."},
            },
            "required": ["side", "quantity", "symbol"],
        },
    },
    {
        "name": "prepare_reset_portfolio",
        "description": "Prepare a virtual portfolio reset/clear action for explicit user confirmation. NEVER deletes without confirmation.",
        "parameters": {"type": "OBJECT", "properties": {}},
    },
    {
        "name": "watcher_action",
        "description": "Operate the Phase 3 24/7 Watcher (open studio, scan now, start radar, stop radar, or simulate shock).",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "action": {"type": "STRING", "description": "One of: scan, open, start, stop, simulate_shock."},
                "symbol": {"type": "STRING", "description": "Ticker symbol."},
            },
            "required": ["action", "symbol"],
        },
    },
    {
        "name": "export_report",
        "description": "Download a verified investment memorandum report in pdf, markdown, or html format.",
        "parameters": {
            "type": "OBJECT",
            "properties": {
                "format": {"type": "STRING", "description": "One of: pdf, markdown, html."},
                "symbol": {"type": "STRING", "description": "Ticker symbol."},
            },
            "required": ["format", "symbol"],
        },
    },
]


def validate_tool_call(tool_name: str, args: Dict[str, Any], default_symbol: str) -> Tuple[bool, Dict[str, Any], Optional[str]]:
    """Strictly validates tool name and arguments before execution."""
    if not isinstance(args, dict):
        return False, {}, "Tool arguments must be a JSON object."

    if tool_name in ("get_investment_dossier", "get_market_snapshot", "switch_asset", "run_pipeline", "start_debate"):
        sym = str(args.get("symbol") or default_symbol).upper().strip()
        if not sym or not TICKER_RE.match(sym):
            return False, {}, f"Invalid ticker symbol '{sym}'."
        return True, {"symbol": sym}, None

    if tool_name == "get_forecast":
        sym = str(args.get("symbol") or default_symbol).upper().strip()
        if not sym or not TICKER_RE.match(sym):
            return False, {}, f"Invalid ticker symbol '{sym}'."
        try:
            days = int(args.get("days", 90))
        except (TypeError, ValueError):
            return False, {}, "Forecast days must be an integer between 5 and 252."
        if days < 5 or days > 252:
            return False, {}, "Forecast days must be between 5 and 252."
        return True, {"symbol": sym, "days": days}, None

    if tool_name in ("get_portfolio_summary", "prepare_reset_portfolio"):
        return True, {}, None

    if tool_name == "resolve_ticker":
        q = str(args.get("query") or "").strip()
        if not q or len(q) > 80:
            return False, {}, "Ticker search query must be 1 to 80 characters."
        return True, {"query": q}, None

    if tool_name == "navigate_ui":
        view = str(args.get("view") or "").lower().strip()
        if view not in ALLOWED_VIEWS:
            return False, {}, f"Invalid view '{view}'. Allowed views: {', '.join(sorted(ALLOWED_VIEWS))}."
        return True, {"view": view}, None

    if tool_name == "prepare_paper_trade":
        side = str(args.get("side") or "").upper().strip()
        if side not in ("BUY", "SELL"):
            return False, {}, "Trade side must be BUY or SELL."
        try:
            qty = float(args.get("quantity"))
        except (TypeError, ValueError):
            return False, {}, "Trade quantity must be a positive number."
        if not (qty > 0 and qty <= 1_000_000):
            return False, {}, "Trade quantity must be greater than 0."
        sym = str(args.get("symbol") or default_symbol).upper().strip()
        if not sym or not TICKER_RE.match(sym):
            return False, {}, f"Invalid ticker symbol '{sym}'."
        return True, {"side": side, "quantity": qty, "symbol": sym}, None

    if tool_name == "watcher_action":
        action = str(args.get("action") or "").lower().strip()
        if action not in ALLOWED_WATCHER_ACTIONS:
            return False, {}, f"Invalid watcher action '{action}'."
        sym = str(args.get("symbol") or default_symbol).upper().strip()
        if not sym or not TICKER_RE.match(sym):
            return False, {}, f"Invalid ticker symbol '{sym}'."
        return True, {"action": action, "symbol": sym}, None

    if tool_name == "export_report":
        fmt = str(args.get("format") or "pdf").lower().strip()
        if fmt not in ALLOWED_EXPORT_FORMATS:
            return False, {}, f"Invalid export format '{fmt}'. Allowed: pdf, markdown, html."
        sym = str(args.get("symbol") or default_symbol).upper().strip()
        if not sym or not TICKER_RE.match(sym):
            return False, {}, f"Invalid ticker symbol '{sym}'."
        return True, {"format": fmt, "symbol": sym}, None

    return False, {}, f"Unknown tool '{tool_name}'."


def _sanitize_args_for_log(args: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not args:
        return {}
    return {k: v for k, v in args.items() if "key" not in k.lower() and "secret" not in k.lower() and "token" not in k.lower()}


def _build_gemini_candidate_models(primary_model: str, *, allow_failover: bool) -> List[str]:
    """
    Returns ordered Gemini-only models to attempt.
    Honors configured `primary_model` first unless it recently returned 503/404/timeout (5-min cooldown).
    """
    if not allow_failover:
        return [primary_model]

    now = time.monotonic()
    candidates: List[str] = []
    if _unhealthy_gemini_models.get(primary_model, 0.0) <= now:
        candidates.append(primary_model)
    for fallback_m in GEMINI_RESILIENT_MODELS:
        if fallback_m != primary_model and fallback_m not in candidates:
            if _unhealthy_gemini_models.get(fallback_m, 0.0) <= now:
                candidates.append(fallback_m)
    if not candidates:
        candidates = [primary_model] + [m for m in GEMINI_RESILIENT_MODELS if m != primary_model]
    return candidates


def _call_gemini_raw(
    *,
    payload: Dict[str, Any],
    api_key: str,
    model: str,
    timeout: int = 12,
    urlopen_fn: Optional[Callable[..., Any]] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], bool, str]:
    """
    Calls the Google Gemini REST API. On live calls (when `urlopen_fn` is None),
    automatically fails over to fast healthy Gemini models on HTTP 503/502/504/404 or timeout
    so users get real Gemini answers instead of robotic fallback when a preview model is overloaded.
    Returns (response_json, error_reason, is_429, model_used).
    """
    allow_failover = urlopen_fn is None
    candidate_models = _build_gemini_candidate_models(model, allow_failover=allow_failover)
    opener = urlopen_fn or urllib.request.urlopen
    data = json.dumps(payload).encode("utf-8")

    last_reason: Optional[str] = None
    last_model = model

    for idx, candidate in enumerate(candidate_models):
        last_model = candidate
        # Keep primary timeout crisp (6s) when failover candidates exist so failover feels instant
        eff_timeout = min(timeout, 6) if (allow_failover and idx == 0 and len(candidate_models) > 1) else timeout
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{candidate}:generateContent?key={api_key}"
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})

        try:
            with opener(req, timeout=eff_timeout) as resp:
                _unhealthy_gemini_models.pop(candidate, None)
                return json.loads(resp.read().decode("utf-8")), None, False, candidate
        except urllib.error.HTTPError as exc:
            body_preview = ""
            try:
                body_preview = exc.read().decode("utf-8", errors="replace")[:300]
            except Exception:
                pass
            is_429 = exc.code == 429
            last_reason = (
                f"Gemini API rate/quota limit reached (HTTP 429 on {candidate})"
                if is_429
                else f"Gemini HTTP {exc.code} ({candidate})"
            )
            logger.error("Gemini FunctionCall HTTPError | model=%s | status=%s | detail=%s", candidate, exc.code, body_preview)
            if is_429:
                return None, last_reason, True, candidate
            if allow_failover and exc.code in (404, 500, 502, 503, 504):
                _unhealthy_gemini_models[candidate] = time.monotonic() + MODEL_COOLDOWN_SECONDS
                continue
            return None, last_reason, False, candidate
        except urllib.error.URLError as exc:
            last_reason = f"Gemini network error ({candidate}): {exc.reason}"
            logger.error("Gemini FunctionCall URLError | model=%s | reason=%s", candidate, exc.reason)
            if allow_failover and ("timed out" in str(exc.reason).lower() or isinstance(exc.reason, TimeoutError)):
                _unhealthy_gemini_models[candidate] = time.monotonic() + MODEL_COOLDOWN_SECONDS
                continue
            return None, last_reason, False, candidate
        except TimeoutError:
            last_reason = f"Gemini request timed out ({candidate})"
            logger.error("Gemini FunctionCall timeout | model=%s | timeout=%ss", candidate, eff_timeout)
            if allow_failover:
                _unhealthy_gemini_models[candidate] = time.monotonic() + MODEL_COOLDOWN_SECONDS
                continue
            return None, last_reason, False, candidate
        except Exception as exc:
            last_reason = f"Gemini request error ({candidate}): {type(exc).__name__}"
            logger.error("Gemini FunctionCall error | model=%s | error=%s", candidate, exc)
            return None, last_reason, False, candidate

    return None, last_reason, False, last_model


def _extract_gemini_parts(resp: Dict[str, Any]) -> Tuple[Optional[Dict[str, Any]], Optional[str], Optional[Dict[str, Any]]]:
    """
    Extracts (function_call_dict, text_reply, raw_model_content).
    Preserving `raw_model_content` keeps Gemini 3.x `thoughtSignature` fields intact
    when sending the tool result back on Call 2.
    """
    try:
        content = resp["candidates"][0]["content"]
        parts = content["parts"]
    except (KeyError, IndexError, TypeError):
        return None, None, None

    text_chunks: List[str] = []
    for part in parts:
        if "functionCall" in part and isinstance(part["functionCall"], dict):
            model_content = {"role": content.get("role", "model"), "parts": parts}
            return part["functionCall"], None, model_content
        if "text" in part and part["text"]:
            text_chunks.append(str(part["text"]).strip())
    return None, (" ".join(text_chunks).strip() if text_chunks else None), None


def assist_with_finley(
    *,
    message: str,
    active_symbol: str,
    api_key: Optional[str],
    model: str,
    market_fetcher: Callable[..., Dict[str, Any]],
    forecast_fetcher: Callable[[str, int], Dict[str, Any]],
    portfolio_fetcher: Callable[[], Dict[str, Any]],
    watcher_scanner: Callable[[str], Dict[str, Any]],
    fallback_responder: Callable[[str, str], str],
    history: Optional[List[Dict[str, Any]]] = None,
    last_symbol: Optional[str] = None,
    search_fetcher: Optional[Callable[[str], List[Dict[str, Any]]]] = None,
    urlopen_fn: Optional[Callable[..., Any]] = None,
) -> Dict[str, Any]:
    """
    Unified Phase A + Phase B + Phase C Finley backend brain (memory & follow-ups).
    """
    t0 = time.perf_counter()
    clean_msg = (message or "").strip()
    symbol = (active_symbol or "NIFTY").upper().strip()
    sanitized_history = _sanitize_history_turns(history, max_turns=10)
    effective_symbol = _resolve_effective_symbol(
        clean_msg,
        symbol,
        sanitized_history,
        last_symbol=last_symbol,
        search_fetcher=search_fetcher,
    )
    is_invest_eval = bool(INVESTMENT_EVAL_RE.search(clean_msg))
    history_sig = "|".join(f"{t['role'][0]}:{t['text'][:40]}" for t in sanitized_history[-3:])
    cache_key = f"{effective_symbol}::{clean_msg.lower()}::{bool(api_key)}::{model}::{history_sig}"

    # Skip response cache for investment-evaluation queries (must always fetch fresh data!)
    now = time.monotonic()
    if not is_invest_eval and cache_key in _assist_response_cache:
        ts, cached_resp = _assist_response_cache[cache_key]
        if (now - ts) < ASSIST_CACHE_TTL:
            duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            logger.info(
                "FINLEY_ASSIST | route=cache | tool=%s | args={} | durationMs=%.2f | geminiCalls=0 | success=True | usedFallback=%s",
                cached_resp.get("toolUsed"),
                duration_ms,
                cached_resp.get("usedFallback"),
            )
            return {**cached_resp, "cached": True, "durationMs": duration_ms}

    gemini_calls = 0
    tool_used: Optional[str] = None
    tool_args: Dict[str, Any] = {}
    client_action: Optional[Dict[str, Any]] = None
    pending_action: Optional[Dict[str, Any]] = None
    screen_data: Optional[Dict[str, Any]] = None
    requires_confirmation = False
    route = "rule_fallback"
    used_fallback = True
    fallback_reason: Optional[str] = "No GEMINI_API_KEY configured" if not api_key else None
    rate_limited = False
    reply_text = ""
    success = True

    def _execute_validated_tool(name: str, v_args: Dict[str, Any]) -> Tuple[Dict[str, Any], Optional[str]]:
        nonlocal client_action, pending_action, requires_confirmation, screen_data

        if name == "get_investment_dossier":
            sym = v_args["symbol"]
            data = _invoke_market_fetcher(market_fetcher, sym, force_refresh=True)
            fc = forecast_fetcher(sym, 90)
            raw_port = portfolio_fetcher() or {}
            port = enrich_portfolio_with_pnl(raw_port, market_fetcher=market_fetcher)
            quality = audit_market_data_quality(data, forecast=fc)
            screen_data = _build_screen_data(data, quality, forecast=fc, portfolio_summary=port)
            return {
                **screen_data,
                "headlines": (data.get("headlines") or [])[:4],
                "bullPoints": data.get("bullPoints") or [],
                "bearPoints": data.get("bearPoints") or [],
                "thesis": data.get("thesis"),
            }, None

        if name == "get_market_snapshot":
            sym = v_args["symbol"]
            data = _invoke_market_fetcher(market_fetcher, sym, force_refresh=is_invest_eval)
            quality = audit_market_data_quality(data)
            screen_data = _build_screen_data(data, quality)
            return {
                "symbol": data.get("symbol"),
                "name": data.get("name"),
                "price": data.get("price"),
                "numericPrice": data.get("numericPrice"),
                "change": data.get("change"),
                "rsi": data.get("rsi"),
                "dma50": data.get("dma50"),
                "pe": data.get("pe"),
                "marketCap": data.get("marketCap"),
                "sentiment": data.get("sentiment"),
                "confidence": data.get("confidence"),
                "headlines": (data.get("headlines") or [])[:3],
                "bullPoints": data.get("bullPoints") or [],
                "bearPoints": data.get("bearPoints") or [],
                "thesis": data.get("thesis"),
                **quality,
            }, None

        if name == "get_forecast":
            sym = v_args["symbol"]
            fc = forecast_fetcher(sym, v_args["days"])
            md = _invoke_market_fetcher(market_fetcher, sym, force_refresh=False)
            quality = audit_market_data_quality(md, forecast=fc)
            screen_data = _build_screen_data(md, quality, forecast=fc)
            return {
                "symbol": sym,
                "horizonDays": fc.get("horizonDays"),
                "simulations": fc.get("simulations"),
                "p10Target": fc.get("p10Target"),
                "p50Target": fc.get("p50Target"),
                "p90Target": fc.get("p90Target"),
                "annualizedVolatilityPct": fc.get("annualizedVolatilityPct"),
                "upsideProbabilityPct": fc.get("upsideProbabilityPct"),
                "hasSufficientHistory": fc.get("hasSufficientHistory"),
                **quality,
            }, None

        if name == "get_portfolio_summary":
            raw_p = portfolio_fetcher() or {}
            enriched = enrich_portfolio_with_pnl(raw_p, market_fetcher=market_fetcher)
            screen_data = {
                "symbol": symbol,
                "portfolio": enriched,
                "fetchedLabel": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                "isStale": False,
                "missingFields": [],
                "delayNotice": DELAY_NOTICE,
            }
            return enriched, None

        if name == "resolve_ticker":
            return resolve_ticker_query(v_args["query"], search_fetcher=search_fetcher), None

        if name == "navigate_ui":
            client_action = {"type": "navigate", "view": v_args["view"]}
            return {"ok": True, "view": v_args["view"]}, f"Opening the {v_args['view']} view."

        if name == "switch_asset":
            client_action = {"type": "switch_asset", "symbol": v_args["symbol"]}
            return {"ok": True, "symbol": v_args["symbol"]}, f"Switching active asset to {v_args['symbol']}."

        if name == "run_pipeline":
            client_action = {"type": "run_pipeline", "symbol": v_args["symbol"]}
            return {"ok": True, "symbol": v_args["symbol"]}, f"Starting the 4-phase multi-agent pipeline for {v_args['symbol']}."

        if name == "start_debate":
            client_action = {"type": "start_debate", "symbol": v_args["symbol"]}
            return {"ok": True, "symbol": v_args["symbol"]}, f"Opening the Debate Arena and starting the live debate for {v_args['symbol']}."

        if name == "prepare_paper_trade":
            sym = v_args["symbol"]
            side = v_args["side"]
            qty = v_args["quantity"]
            quote = _invoke_market_fetcher(market_fetcher, sym, force_refresh=False)
            unit_price = float(quote.get("numericPrice") or 0.0)
            currency = "₹" if "₹" in str(quote.get("price", "")) else "$"
            est_total = round(unit_price * qty, 2)
            requires_confirmation = True
            pending_action = {
                "type": "paper_trade",
                "side": side,
                "quantity": qty,
                "symbol": sym,
                "unitPrice": unit_price,
                "estimatedTotal": est_total,
                "currency": currency,
            }
            prompt_msg = (
                f"Please confirm: {side} {qty:g} shares of {sym} at {currency}{unit_price:,.2f} "
                f"(estimated {currency}{est_total:,.2f}). Say or type 'confirm' to execute, or 'cancel' to abort."
            )
            return pending_action, prompt_msg

        if name == "prepare_reset_portfolio":
            requires_confirmation = True
            pending_action = {"type": "reset_portfolio"}
            return pending_action, (
                "Please confirm: Reset your simulated portfolio back to $100,000 USD and ₹10,00,000 INR "
                "and clear all open holdings? Say or type 'confirm' to proceed, or 'cancel' to keep your data."
            )

        if name == "watcher_action":
            if v_args["action"] == "scan":
                scan_out = watcher_scanner(v_args["symbol"])
                ev = scan_out.get("evaluation") or {}
                return ev, ev.get("message") or f"Watcher scan completed for {v_args['symbol']}."
            client_action = {"type": "watcher_action", "action": v_args["action"], "symbol": v_args["symbol"]}
            return {"ok": True, **v_args}, f"Executing watcher action '{v_args['action']}' for {v_args['symbol']}."

        if name == "export_report":
            client_action = {"type": "export_report", "format": v_args["format"], "symbol": v_args["symbol"]}
            return {"ok": True, **v_args}, f"Exporting the verified {v_args['format'].upper()} memorandum for {v_args['symbol']}."

        return {"error": f"Unhandled tool {name}"}, None

    # === GEMINI FUNCTION CALLING PATH (MAX 2 MODEL CALLS) ===
    active_model_used = model
    if api_key:
        system_instruction = (
            f"You are Finley, FinCrew AI's warm, intelligent, Siri/Alexa-style voice and chat financial assistant inside the FinCrew AI application. "
            f"Current dashboard asset: {symbol}. Most recently discussed asset in conversation: {effective_symbol}. "
            f"When the user asks a follow-up using 'it', 'its', 'that stock', or omits the ticker, refer to {effective_symbol}. "
            f"CONVERSATION STYLE: "
            f"- Explain investing, stocks, technical indicators (RSI, 50-DMA, P/E, market cap, Monte Carlo GBM), portfolio ideas, and FinCrew AI features like a great human mentor—clear, natural, engaging, and complete (3-5 crisp sentences for normal questions). "
            f"- Write plain conversational English with NO markdown asterisks, hash headings, or robotic parenthetical timestamps (the UI already displays the verified data card and fetch timestamp separately below your message). "
            f"- Always finish every explanation cleanly with complete sentences—never cut off mid-thought. "
            f"GROUNDING RULES (STRICT): "
            f"1) Always fetch live asset numbers through tools (use get_investment_dossier for 'Should I invest in X?' questions, or get_market_snapshot for explaining metrics like RSI/P/E/price on {effective_symbol}). NEVER invent or calculate live asset numbers yourself. "
            f"2) For investment suitability questions ('Should I invest in X?'): mention when the data was fetched (fetchedLabel) and that Yahoo Finance quotes may be delayed (and flag isStale or missingFields if any), then present (a) what supports it, (b) what argues against it and the main risks, (c) what the data cannot tell, (d) ONE question about the user's time horizon and risk comfort, and (e) state clearly that this is educational analysis, not financial advice. Never guarantee outcomes or issue buy/sell orders. "
            f"3) For explicit trade/reset commands, ALWAYS call prepare_paper_trade or prepare_reset_portfolio so the user confirms first."
        )

        history_contents = [
            {"role": turn["role"], "parts": [{"text": turn["text"]}]}
            for turn in sanitized_history
        ]

        call1_payload = {
            "systemInstruction": {"parts": [{"text": system_instruction}]},
            "contents": history_contents + [{"role": "user", "parts": [{"text": clean_msg}]}],
            "tools": [{"functionDeclarations": GEMINI_TOOL_DECLARATIONS}],
            "generationConfig": {"temperature": 0.45, "maxOutputTokens": 700},
        }

        gemini_calls += 1
        resp1, err1, is_429_1, used_m1 = _call_gemini_raw(
            payload=call1_payload,
            api_key=api_key,
            model=model,
            timeout=12,
            urlopen_fn=urlopen_fn,
        )
        active_model_used = used_m1

        if resp1 is not None:
            fn_call, direct_text, raw_model_content = _extract_gemini_parts(resp1)
            if fn_call:
                fn_name = str(fn_call.get("name") or "")
                fn_raw_args = fn_call.get("args") or {}
                valid, validated_args, val_err = validate_tool_call(fn_name, fn_raw_args, effective_symbol)
                tool_used = fn_name
                tool_args = validated_args

                if not valid:
                    route = "gemini_tool_validation_error"
                    used_fallback = False
                    fallback_reason = None
                    success = False
                    reply_text = f"I couldn't run that action because the parameters were invalid: {val_err}"
                else:
                    try:
                        tool_result, immediate_reply = _execute_validated_tool(fn_name, validated_args)
                    except Exception as tool_exc:
                        logger.error("Finley tool execution failed | tool=%s | error=%s", fn_name, tool_exc)
                        tool_result = {"error": str(tool_exc)}
                        immediate_reply = f"I ran into an error while executing {fn_name}: {tool_exc}"
                        success = False

                    if immediate_reply is not None:
                        route = "gemini_tool_action"
                        used_fallback = False
                        fallback_reason = None
                        reply_text = immediate_reply
                    else:
                        gemini_calls += 1
                        model_turn = raw_model_content or {
                            "role": "model",
                            "parts": [{"functionCall": {"name": fn_name, "args": validated_args}}],
                        }
                        call2_payload = {
                            "systemInstruction": {"parts": [{"text": system_instruction}]},
                            "contents": history_contents + [
                                {"role": "user", "parts": [{"text": clean_msg}]},
                                model_turn,
                                {
                                    "role": "user",
                                    "parts": [
                                        {
                                            "functionResponse": {
                                                "name": fn_name,
                                                "response": {"result": tool_result},
                                            }
                                        }
                                    ],
                                },
                            ],
                            "generationConfig": {"temperature": 0.45, "maxOutputTokens": 700},
                        }
                        resp2, err2, is_429_2, used_m2 = _call_gemini_raw(
                            payload=call2_payload,
                            api_key=api_key,
                            model=active_model_used,
                            timeout=12,
                            urlopen_fn=urlopen_fn,
                        )
                        active_model_used = used_m2
                        if resp2 is not None:
                            _, explained, _ = _extract_gemini_parts(resp2)
                            if explained:
                                route = "gemini_tool_explained"
                                used_fallback = False
                                fallback_reason = None
                                reply_text = explained
                            else:
                                fallback_reason = f"Gemini returned empty explanation ({active_model_used})"
                        else:
                            fallback_reason = err2
                            rate_limited = is_429_2
            elif direct_text:
                route = "gemini_direct"
                used_fallback = False
                fallback_reason = None
                reply_text = direct_text
            else:
                fallback_reason = f"Gemini returned empty response ({active_model_used})"
        else:
            fallback_reason = err1
            rate_limited = is_429_1

    # === RULE-BASED FALLBACK PATH (GROUNDED WITH FRESHNESS & MISSING-DATA AUDIT) ===
    if used_fallback:
        route = "rule_fallback_429" if rate_limited else "rule_fallback"
        if is_invest_eval:
            eval_sym = _extract_symbol_from_eval_message(clean_msg, effective_symbol, search_fetcher=search_fetcher)
            tool_used = "get_investment_dossier"
            tool_args = {"symbol": eval_sym}
            try:
                fresh_md = _invoke_market_fetcher(market_fetcher, eval_sym, force_refresh=True)
                fc = forecast_fetcher(eval_sym, 90)
                quality = audit_market_data_quality(fresh_md, forecast=fc)
                screen_data = _build_screen_data(fresh_md, quality, forecast=fc)
                base_reply = _build_investment_evaluation_fallback(fresh_md, fc, quality)
            except Exception as eval_exc:
                logger.warning("Investment evaluation fallback fetch error for %s: %s", eval_sym, eval_exc)
                base_reply = fallback_responder(clean_msg, eval_sym)
        else:
            base_reply = fallback_responder(clean_msg, effective_symbol)
            try:
                md = _invoke_market_fetcher(market_fetcher, effective_symbol, force_refresh=False)
                quality = audit_market_data_quality(md)
                screen_data = _build_screen_data(md, quality)
                freshness_tail = f" (Data fetched: {quality['fetchedLabel']}; quotes may be delayed.)"
                if quality["isStale"]:
                    freshness_tail += " Note: snapshot may be stale."
                if quality["missingFields"]:
                    freshness_tail += f" Missing: {', '.join(quality['missingFields'])}."
                base_reply = f"{base_reply}{freshness_tail}"
            except Exception:
                pass

        if rate_limited:
            reply_text = f"Gemini API rate limit reached — switching to FinCrew's rule-based fallback. {base_reply}"
        else:
            reply_text = base_reply

    resolved_symbol = (screen_data or {}).get("symbol") or tool_args.get("symbol") or effective_symbol
    spoken_reply = _make_spoken_summary(reply_text, screen_data, is_invest_eval=is_invest_eval)
    duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    logger.info(
        "FINLEY_ASSIST | route=%s | tool=%s | args=%s | resolvedSymbol=%s | durationMs=%.2f | geminiCalls=%d | success=%s | usedFallback=%s",
        route,
        tool_used,
        _sanitize_args_for_log(tool_args),
        resolved_symbol,
        duration_ms,
        gemini_calls,
        success,
        used_fallback,
    )

    result_payload = {
        "reply": reply_text,
        "spokenReply": spoken_reply,
        "screenData": screen_data,
        "resolvedSymbol": resolved_symbol,
        "route": route,
        "toolUsed": tool_used,
        "toolArgs": _sanitize_args_for_log(tool_args),
        "clientAction": client_action,
        "requiresConfirmation": requires_confirmation,
        "pendingAction": pending_action,
        "model": f"Google Gemini ({active_model_used})" if not used_fallback else "Rule-Based Fallback Engine (FinCrew Grounded)",
        "usedFallback": used_fallback,
        "fallbackReason": fallback_reason,
        "rateLimited": rate_limited,
        "geminiCalls": gemini_calls,
        "durationMs": duration_ms,
        "cached": False,
        "timestamp": datetime.now().isoformat(),
    }

    if success and not is_invest_eval and not requires_confirmation and client_action is None and not rate_limited:
        _assist_response_cache[cache_key] = (now, result_payload)

    return result_payload
