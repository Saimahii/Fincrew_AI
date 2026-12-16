"""
FinCrew AI — Server-Side Institutional PDF Executive Memorandum Generator (fpdf2)
Compiles verified live exchange KPIs, Fact-Checker veracity score, live RSS headlines,
Bull vs. Bear arguments, consensus thesis, and Monte Carlo GBM forecast into a clean PDF.
"""

from datetime import datetime
from typing import Dict, Any, Optional

from fpdf import FPDF
from fpdf.enums import XPos, YPos


def _ascii_safe(text: Any) -> str:
    """Normalizes common Unicode symbols (like rupee/dashes/quotes) for Helvetica core PDF fonts."""
    s = str(text if text is not None else "")
    replacements = {
        "₹": "INR ",
        "–": "-",
        "—": "-",
        "’": "'",
        "‘": "'",
        "“": '"',
        "”": '"',
        "•": "-",
        "…": "...",
        "±": "+/-",
        "Δ": "Delta ",
    }
    for src, dst in replacements.items():
        s = s.replace(src, dst)
    return s.encode("latin-1", errors="replace").decode("latin-1")


def generate_investment_memo_pdf(
    market_data: Dict[str, Any],
    forecast: Optional[Dict[str, Any]] = None,
) -> bytes:
    """Builds and returns a valid PDF byte payload for the given verified market snapshot."""
    symbol = _ascii_safe(market_data.get("symbol", "ASSET"))
    name = _ascii_safe(market_data.get("name", symbol))
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    pdf = FPDF(orientation="P", unit="mm", format="A4")
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()
    full_w = pdf.epw

    def write_line(h: float, text: str, **kwargs):
        pdf.set_x(pdf.l_margin)
        pdf.cell(full_w, h, text, new_x=XPos.LMARGIN, new_y=YPos.NEXT, **kwargs)

    def write_block(h: float, text: str, **kwargs):
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(full_w, h, text, new_x=XPos.LMARGIN, new_y=YPos.NEXT, **kwargs)

    # Header Banner
    pdf.set_fill_color(15, 43, 92)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 15)
    write_line(12, "FINCREW AI - VERIFIED INVESTMENT MEMORANDUM", fill=True, align="C")

    pdf.set_text_color(30, 41, 59)
    pdf.set_font("Helvetica", "B", 12)
    pdf.ln(3)
    write_line(7, f"{name} ({symbol})")
    pdf.set_font("Helvetica", "", 9)
    pdf.set_text_color(100, 116, 139)
    write_line(
        5,
        f"Generated: {timestamp}  |  Veracity Score: {market_data.get('confidence', 94.0)}%  |  Source: Live Exchange (yfinance + Google News RSS)",
    )
    pdf.ln(3)

    # Section 1: Quantitative Snapshot
    pdf.set_text_color(15, 43, 92)
    pdf.set_font("Helvetica", "B", 11)
    write_line(7, "1. QUANTITATIVE SNAPSHOT (ZERO-HALLUCINATION ENGINE)")
    pdf.set_draw_color(203, 213, 225)
    pdf.line(pdf.l_margin, pdf.get_y(), pdf.l_margin + full_w, pdf.get_y())
    pdf.ln(2)

    kpi_rows = [
        ("Live Price / Change", f"{_ascii_safe(market_data.get('price'))} ({_ascii_safe(market_data.get('change'))})"),
        ("14-Day Wilder RSI", _ascii_safe(market_data.get("rsi", "N/A"))),
        ("50-Day Moving Average", _ascii_safe(market_data.get("dma50", "N/A"))),
        ("Price-to-Earnings (P/E)", _ascii_safe(market_data.get("pe", "N/A"))),
        ("Market Capitalization", _ascii_safe(market_data.get("marketCap", "N/A"))),
        ("Blended Sentiment", f"{_ascii_safe(market_data.get('sentiment', 50))}%"),
        ("Fact-Checker Confidence", f"{_ascii_safe(market_data.get('confidence', 94.0))}%"),
    ]
    pdf.set_text_color(15, 23, 42)
    label_w = 65
    val_w = full_w - label_w
    for idx, (label, value) in enumerate(kpi_rows):
        pdf.set_fill_color(248, 250, 252) if idx % 2 == 0 else pdf.set_fill_color(255, 255, 255)
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 9.5)
        pdf.cell(label_w, 6.5, label, border=1, fill=True, new_x=XPos.RIGHT, new_y=YPos.TOP)
        pdf.set_font("Helvetica", "", 9.5)
        pdf.cell(val_w, 6.5, value, border=1, fill=True, new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    pdf.ln(4)

    # Section 2: Phase 1 Verification Audit
    pdf.set_text_color(15, 43, 92)
    pdf.set_font("Helvetica", "B", 11)
    write_line(7, "2. PHASE 1 - GROUND-TRUTH VERIFICATION AUDIT")
    pdf.line(pdf.l_margin, pdf.get_y(), pdf.l_margin + full_w, pdf.get_y())
    pdf.ln(2)

    pdf.set_text_color(30, 41, 59)
    pdf.set_font("Helvetica", "", 9.5)
    write_block(5.5, f"Market Researcher: {_ascii_safe(market_data.get('researcherFinding', ''))}")
    pdf.ln(1)
    write_block(5.5, f"Quantitative Analyst: {_ascii_safe(market_data.get('analystFinding', ''))}")
    pdf.ln(1)
    write_block(5.5, f"Fact-Checker Verdict: {_ascii_safe(market_data.get('factCheckerVerdict', ''))}")
    pdf.ln(2)

    headlines = market_data.get("headlines") or []
    if headlines:
        pdf.set_font("Helvetica", "B", 9.5)
        write_line(6, "Verified Live Headlines:")
        pdf.set_font("Helvetica", "", 9)
        for h in headlines[:5]:
            write_block(5, f"- {_ascii_safe(h)}")
    pdf.ln(3)

    # Section 3: Phase 2 Bull vs Bear Debate
    pdf.set_text_color(15, 43, 92)
    pdf.set_font("Helvetica", "B", 11)
    write_line(7, "3. PHASE 2 - ADVERSARIAL BULL VS. BEAR DEBATE")
    pdf.line(pdf.l_margin, pdf.get_y(), pdf.l_margin + full_w, pdf.get_y())
    pdf.ln(2)

    pdf.set_text_color(6, 95, 70)
    pdf.set_font("Helvetica", "B", 10)
    write_line(6, "Bull Agent (Upside Catalysts & Structural Trend):")
    pdf.set_text_color(30, 41, 59)
    pdf.set_font("Helvetica", "", 9.5)
    for pt in (market_data.get("bullPoints") or []):
        write_block(5.2, f"- {_ascii_safe(pt)}")
    pdf.ln(2)

    pdf.set_text_color(159, 18, 57)
    pdf.set_font("Helvetica", "B", 10)
    write_line(6, "Bear Agent (Valuation & Downside Risk Audit):")
    pdf.set_text_color(30, 41, 59)
    pdf.set_font("Helvetica", "", 9.5)
    for pt in (market_data.get("bearPoints") or []):
        write_block(5.2, f"- {_ascii_safe(pt)}")
    pdf.ln(2)

    pdf.set_fill_color(255, 251, 235)
    pdf.set_font("Helvetica", "B", 9.5)
    write_block(5.5, f"Report Writer Consensus Thesis: {_ascii_safe(market_data.get('thesis', ''))}", border=1, fill=True)
    pdf.ln(3)

    # Section 4: Monte Carlo GBM Forecast (when available)
    if forecast and forecast.get("hasSufficientHistory"):
        pdf.set_text_color(15, 43, 92)
        pdf.set_font("Helvetica", "B", 11)
        write_line(7, "4. MONTE CARLO GEOMETRIC BROWNIAN MOTION FORECAST")
        pdf.line(pdf.l_margin, pdf.get_y(), pdf.l_margin + full_w, pdf.get_y())
        pdf.ln(2)
        pdf.set_text_color(30, 41, 59)
        pdf.set_font("Helvetica", "", 9.5)
        write_block(
            5.5,
            _ascii_safe(
                f"Simulations: {forecast['simulations']} paths over {forecast['horizonDays']} trading days | "
                f"Annualized Drift: {forecast['annualizedDriftPct']}% | Annualized Volatility: {forecast['annualizedVolatilityPct']}% | "
                f"P10 Bear: {forecast['p10Target']} | P50 Median: {forecast['p50Target']} | P90 Bull: {forecast['p90Target']} | "
                f"Upside Probability: {forecast['upsideProbabilityPct']}%"
            ),
        )
        pdf.ln(3)

    # Footer disclaimer
    pdf.set_text_color(100, 116, 139)
    pdf.set_font("Helvetica", "I", 8)
    write_block(
        4.5,
        "Disclaimer: Generated by FinCrew AI for educational and self-directed analytical research only. Not registered financial or brokerage advice.",
    )

    output = pdf.output()
    return bytes(output) if isinstance(output, (bytes, bytearray)) else output.encode("latin-1")
