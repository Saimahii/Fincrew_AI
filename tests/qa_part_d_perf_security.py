"""
FinCrew AI — Part D Performance, Reliability & Security Audit Script
Measures REAL timings (p50 and worst of 10 runs) for every API route,
full pipeline, cold vs. repeat cache hit, 30x rapid burst rate-limit check,
frontend bundle size & largest files, and security basics (browser bundle key scan,
Git history secret scan, CORS allow-list inspection, error leakage check).
Saves raw output verbatim to `docs/qa/part_d_perf_security.txt`.
"""

from datetime import datetime
import json
import math
from pathlib import Path
import re
import statistics
import subprocess
import sys
import time

from fastapi.testclient import TestClient
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import database  # noqa: E402
import finley_brain  # noqa: E402
import server  # noqa: E402
from agents import crew as agents_crew  # noqa: E402


def _make_df(n: int = 120) -> pd.DataFrame:
    dates = pd.date_range(end=datetime.now(), periods=n, freq="B")
    closes = [120.0 + i * 0.25 + 2.5 * math.sin(i * 0.5) for i in range(n)]
    return pd.DataFrame(
        {
            "Close": closes,
            "High": [c + 1.5 for c in closes],
            "Low": [c - 1.5 for c in closes],
            "Volume": [1_500_000.0 + (i % 5) * 200_000.0 for i in range(n)],
        },
        index=dates,
    )


def _time_10(fn):
    samples = []
    statuses = []
    for _ in range(10):
        t0 = time.perf_counter()
        resp = fn()
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        samples.append(elapsed_ms)
        statuses.append(resp.status_code)
    return {
        "p50_ms": round(statistics.median(samples), 2),
        "worst_ms": round(max(samples), 2),
        "min_ms": round(min(samples), 2),
        "statuses": sorted(set(statuses)),
    }


def main():
    lines = ["=== PART D: PERFORMANCE, RELIABILITY & SECURITY AUDIT (RAW OUTPUT) ===", f"Timestamp: {datetime.now().isoformat()}", ""]

    # Configure isolated in-memory DB + deterministic upstream mocks for local backend timing benchmark
    database.configure_database("sqlite:///:memory:")
    database.init_db()
    server.clear_market_cache()
    server.reset_rate_limiter()
    finley_brain.clear_finley_caches()

    sample_df = _make_df(120)

    class MockTicker:
        def __init__(self, _sym):
            pass

        def history(self, period="6mo"):
            return sample_df

        @property
        def info(self):
            return {"shortName": "NVIDIA Corporation", "trailingPE": 48.2, "marketCap": 3_200_000_000_000}

    agents_crew.yf.Ticker = MockTicker
    agents_crew.feedparser.parse = lambda _url: type(
        "Feed", (), {"entries": [type("E", (), {"title": "NVIDIA surges on record AI datacenter growth"})()]}
    )()
    server.get_env = lambda key, default=None: None if key == "GEMINI_API_KEY" else (
        "gemini-3.6-flash" if key == "GEMINI_MODEL" else default
    )

    lines.append("## 1. API Route Timings (10 runs each, local FastAPI TestClient, mocked yfinance/RSS)")
    with TestClient(server.app) as client:
        # Cold (force_refresh=true) vs Repeat (cache hit)
        cold_market = _time_10(lambda: client.get("/api/market/NVDA?force_refresh=true"))
        # Warm cache once then measure 10 cache hits
        client.get("/api/market/NVDA")
        cached_market = _time_10(lambda: client.get("/api/market/NVDA"))

        routes_bench = [
            ("GET /api/health", lambda: client.get("/api/health")),
            ("GET /api/market/NVDA (cold force_refresh)", None),
            ("GET /api/market/NVDA (repeat cache hit)", None),
            ("GET /api/portfolio", lambda: client.get("/api/portfolio")),
            ("POST /api/portfolio/trade", lambda: client.post("/api/portfolio/trade", json={"side": "BUY", "symbol": "NVDA", "quantity": 1, "unitPrice": 125.0, "name": "NVIDIA", "currency": "$"})),
            ("POST /api/portfolio/reset", lambda: client.post("/api/portfolio/reset")),
            ("GET /api/history/analyses", lambda: client.get("/api/history/analyses")),
            ("GET /api/history/debates", lambda: client.get("/api/history/debates")),
            ("GET /api/watcher/rules", lambda: client.get("/api/watcher/rules")),
            ("POST /api/watcher/rules", lambda: client.post("/api/watcher/rules", json={"symbol": "NVDA", "baselinePrice": 120.0, "baselineSentiment": 70, "priceThreshold": 3.0, "sentimentThreshold": 15, "pollIntervalSec": 30, "isActive": True})),
            ("POST /api/watcher/scan/NVDA", lambda: client.post("/api/watcher/scan/NVDA")),
            ("GET /api/watcher/alerts", lambda: client.get("/api/watcher/alerts")),
            ("GET /api/tickers/resolve?q=nvidia", lambda: client.get("/api/tickers/resolve?q=nvidia")),
            ("GET /api/finley/history", lambda: client.get("/api/finley/history")),
            ("GET /api/pipeline/run/NVDA (full pipeline)", lambda: (server.reset_rate_limiter(), client.get("/api/pipeline/run/NVDA"))[1]),
            ("GET /api/pipeline/stream/NVDA (SSE)", lambda: (server.reset_rate_limiter(), client.get("/api/pipeline/stream/NVDA"))[1]),
            ("GET /api/forecast/NVDA (500 GBM paths)", lambda: (server.reset_rate_limiter(), client.get("/api/forecast/NVDA"))[1]),
            ("GET /api/report/NVDA/pdf (fpdf2)", lambda: (server.reset_rate_limiter(), client.get("/api/report/NVDA/pdf"))[1]),
            ("POST /api/chat (rule fallback)", lambda: (server.reset_rate_limiter(), client.post("/api/chat", json={"message": "What is RSI?", "symbol": "NVDA"}))[1]),
            ("POST /api/debate/synthesize (fallback)", lambda: (server.reset_rate_limiter(), client.post("/api/debate/synthesize", json={"symbol": "NVDA", "userInput": "Check risks", "bullBias": 60}))[1]),
            ("POST /api/finley/assist (cold/fresh eval)", lambda: (server.reset_rate_limiter(), client.post("/api/finley/assist", json={"message": "Should I invest in NVDA?", "symbol": "NVDA", "persist": False}))[1]),
            ("POST /api/finley/assist (repeat cached)", lambda: (server.reset_rate_limiter(), client.post("/api/finley/assist", json={"message": "What is the RSI?", "symbol": "NVDA", "persist": False}))[1]),
        ]

        for label, fn in routes_bench:
            if label == "GET /api/market/NVDA (cold force_refresh)":
                res = cold_market
            elif label == "GET /api/market/NVDA (repeat cache hit)":
                res = cached_market
            else:
                res = _time_10(fn)
            lines.append(
                f"  {label:<46} p50={res['p50_ms']:>7.2f} ms | worst={res['worst_ms']:>7.2f} ms | min={res['min_ms']:>7.2f} ms | statuses={res['statuses']}"
            )

        # 30x Rapid Burst Rate-Limit & Cache Test
        lines.append("")
        lines.append("## 2. 30x Rapid Burst Rate-Limit & Caching Check")
        for ep_name, req_fn in [
            ("POST /api/chat (limit 20/min)", lambda: client.post("/api/chat", json={"message": "What is RSI?", "symbol": "NVDA"})),
            ("POST /api/debate/synthesize (limit 10/min)", lambda: client.post("/api/debate/synthesize", json={"symbol": "NVDA", "userInput": "risk?", "bullBias": 60})),
            ("GET /api/pipeline/run/NVDA (limit 15/min)", lambda: client.get("/api/pipeline/run/NVDA")),
            ("POST /api/finley/assist (limit 20/min)", lambda: client.post("/api/finley/assist", json={"message": "Explain RSI", "symbol": "NVDA", "persist": False})),
            ("GET /api/market/NVDA (no limit, 60s TTL cache)", lambda: client.get("/api/market/NVDA")),
        ]:
            server.reset_rate_limiter()
            finley_brain.clear_finley_caches()
            counts = {}
            cached_hits = 0
            t_burst = time.perf_counter()
            for _ in range(30):
                r = req_fn()
                counts[r.status_code] = counts.get(r.status_code, 0) + 1
                if r.status_code == 200:
                    try:
                        if r.json().get("cached") is True:
                            cached_hits += 1
                    except Exception:
                        pass
            burst_ms = round((time.perf_counter() - t_burst) * 1000.0, 2)
            lines.append(f"  {ep_name:<48} counts={counts} | cachedHits={cached_hits} | total30x={burst_ms} ms")

    # 3. Frontend Bundle Size & Largest Files
    lines.append("")
    lines.append("## 3. Frontend Bundle Size (`dist/`) & Largest Source Files (`src/`)")
    dist_dir = REPO_ROOT / "dist"
    if dist_dir.exists():
        dist_files = sorted(
            [(p.relative_to(REPO_ROOT), p.stat().st_size) for p in dist_dir.rglob("*") if p.is_file()],
            key=lambda x: x[1],
            reverse=True,
        )
        total_dist = sum(sz for _, sz in dist_files)
        lines.append(f"  Total dist/ size: {total_dist:,} bytes ({total_dist/1024:.2f} KB)")
        for rel, sz in dist_files[:10]:
            lines.append(f"    {str(rel):<48} {sz:>10,} bytes ({sz/1024:>7.2f} KB)")
    else:
        lines.append("  dist/ not found")

    src_files = sorted(
        [(p.relative_to(REPO_ROOT), p.stat().st_size) for p in (REPO_ROOT / "src").rglob("*") if p.is_file()],
        key=lambda x: x[1],
        reverse=True,
    )
    lines.append("  Top 10 largest source files in src/:")
    for rel, sz in src_files[:10]:
        lines.append(f"    {str(rel):<52} {sz:>8,} bytes ({sz/1024:>6.2f} KB)")

    # 4. Static Audit for Intervals / Event Listeners in src/
    lines.append("")
    lines.append("## 4. Static Audit of setInterval / addEventListener Cleanup in src/")
    for p in sorted((REPO_ROOT / "src").rglob("*.js*")):
        txt = p.read_text(encoding="utf-8", errors="ignore")
        si = len(re.findall(r"\bsetInterval\s*\(", txt))
        ci = len(re.findall(r"\bclearInterval\s*\(", txt))
        ael = len(re.findall(r"\baddEventListener\s*\(", txt))
        rel_l = len(re.findall(r"\bremoveEventListener\s*\(", txt))
        if si or ael:
            lines.append(
                f"  {str(p.relative_to(REPO_ROOT)):<48} setInterval={si} clearInterval={ci} | addEventListener={ael} removeEventListener={rel_l}"
            )

    # 5. Security Basics
    lines.append("")
    lines.append("## 5. Security Basics Audit")
    # 5a. Check dist/ and src/ for hardcoded API keys (AIza..., sk-..., gsk_...)
    secret_re = re.compile(r"(AIza[0-9A-Za-z\-_]{30,}|sk-[A-Za-z0-9]{20,}|gsk_[A-Za-z0-9]{20,})")
    bundle_hits = []
    for folder in (REPO_ROOT / "src", REPO_ROOT / "dist"):
        if not folder.exists():
            continue
        for p in folder.rglob("*"):
            if p.is_file() and p.suffix in (".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".json"):
                content = p.read_text(encoding="utf-8", errors="ignore")
                if secret_re.search(content):
                    bundle_hits.append(str(p.relative_to(REPO_ROOT)))
    lines.append(f"  Hardcoded API keys in src/ or dist/: {len(bundle_hits)} hits ({bundle_hits})")

    # 5b. Check Git tracked files & Git history for .env or leaked keys
    git_env = subprocess.run(["git", "ls-files", ".env", "backend/.env"], cwd=str(REPO_ROOT), capture_output=True, text=True)
    lines.append(f"  .env tracked in Git: {bool(git_env.stdout.strip())} ({git_env.stdout.strip() or 'none'})")
    git_hist = subprocess.run(
        ["git", "log", "--all", "-G", r"AIza[0-9A-Za-z_-]{30,}|gsk_[0-9A-Za-z]{20,}|sk-[0-9A-Za-z]{20,}", "--oneline"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
    )
    lines.append(f"  Git history secret regex matches: {len(git_hist.stdout.splitlines())} commits")
    if git_hist.stdout.strip():
        lines.append("    Matches: " + "; ".join(git_hist.stdout.splitlines()[:5]))

    # 5c. Check CORS allow-list in backend/server.py
    server_src = (BACKEND_DIR / "server.py").read_text(encoding="utf-8", errors="ignore")
    cors_block = re.search(r"add_middleware\([\s\S]{0,400}?CORSMiddleware[\s\S]{0,400}?\)", server_src)
    lines.append("  CORS configuration in backend/server.py:")
    if cors_block:
        for ln in cors_block.group(0).splitlines():
            lines.append("    " + ln)
    else:
        lines.append("    Not found")

    # 5d. Check `detail=str(e)` / raw exception exposure in backend/server.py
    raw_err_hits = []
    for idx, ln in enumerate(server_src.splitlines(), start=1):
        if "HTTPException" in ln and ("str(e)" in ln or "str(exc)" in ln):
            raw_err_hits.append(f"backend/server.py:{idx}: {ln.strip()}")
    lines.append(f"  Raw exception text exposed in HTTPException ({len(raw_err_hits)} hits):")
    for hit in raw_err_hits:
        lines.append("    " + hit)

    # 5e. Check client-side localStorage API key storage note
    ls_key_hits = []
    for p in sorted((REPO_ROOT / "src").rglob("*.js*")):
        txt = p.read_text(encoding="utf-8", errors="ignore")
        if "fincrew_gemini_key" in txt:
            ls_key_hits.append(str(p.relative_to(REPO_ROOT)))
    lines.append(f"  Files reading/writing browser localStorage 'fincrew_gemini_key': {ls_key_hits}")

    out_path = REPO_ROOT / "docs" / "qa" / "part_d_perf_security.txt"
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
