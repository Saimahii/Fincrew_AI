"""
FinCrew AI — Quantitative Analytics & Historical Series Engine
Handles vectorized Pandas calculations for RSI-14, 50-DMA, volatility/drawdown,
volume ratio, and real historical OHLCV series extraction from yfinance.
"""

import math
import pandas as pd


def _safe_float(val, default: float = 0.0) -> float:
    """Converts a value to a finite float, returning `default` for NaN/Inf/None."""
    try:
        num = float(val)
        return num if math.isfinite(num) else default
    except (TypeError, ValueError):
        return default


def calculate_rsi_series(series: pd.Series, period: int = 14) -> pd.Series:
    """Computes rolling 14-period RSI series safely without NaN division crashes."""
    delta = series.diff()
    gain = delta.where(delta > 0, 0.0).rolling(window=period, min_periods=1).mean()
    loss = (-delta.where(delta < 0, 0.0)).rolling(window=period, min_periods=1).mean()
    rs = gain / loss.replace(0, float("nan"))
    rsi_series = 100.0 - (100.0 / (1.0 + rs))
    return rsi_series.fillna(50.0).clip(0.0, 100.0)


def calculate_rsi(series: pd.Series, period: int = 14) -> float:
    """Returns the latest 14-period RSI value rounded to 1 decimal place."""
    if len(series) < 2:
        return 50.0
    rsi_series = calculate_rsi_series(series, period=period)
    return round(_safe_float(rsi_series.iloc[-1], 50.0), 1)


def compute_market_metrics(history: pd.DataFrame) -> dict:
    """
    Extracts verified technical metrics and historical chart points from a yfinance DataFrame.
    Drops NaN/non-finite closing bars and guarantees strict JSON-compliant finite floats.
    """
    empty_result = {
        "current_price": 0.0,
        "prev_close": 0.0,
        "pct_change": 0.0,
        "change_pct_str": "+0.00%",
        "dma50": 0.0,
        "dma_spread_pct": 0.0,
        "rsi": 50.0,
        "high_6m": 0.0,
        "low_6m": 0.0,
        "drawdown_pct": 0.0,
        "vol_ratio": 1.0,
        "history_series": [],
    }

    if history is None or history.empty or "Close" not in history.columns:
        return empty_result

    raw_close = pd.to_numeric(history["Close"], errors="coerce")
    valid_mask = raw_close.notna() & raw_close.map(lambda x: math.isfinite(float(x)) and float(x) > 0)
    clean_history = history.loc[valid_mask]
    if clean_history.empty:
        return empty_result

    close = pd.to_numeric(clean_history["Close"], errors="coerce").astype(float)
    if "Volume" in clean_history.columns:
        volume = pd.to_numeric(clean_history["Volume"], errors="coerce").fillna(0.0).astype(float)
        volume = volume.map(lambda v: v if math.isfinite(v) and v >= 0 else 0.0)
    else:
        volume = pd.Series([0.0] * len(close), index=close.index)

    current_price = _safe_float(close.iloc[-1], 0.0)
    prev_close = _safe_float(close.iloc[-2], current_price) if len(close) >= 2 else current_price
    pct_change = _safe_float(((current_price - prev_close) / prev_close * 100.0) if prev_close > 0 else 0.0, 0.0)
    change_pct_str = f"+{pct_change:.2f}%" if pct_change >= 0 else f"{pct_change:.2f}%"

    sma50_series = close.rolling(window=50, min_periods=1).mean()
    dma50 = _safe_float(sma50_series.iloc[-1], current_price)
    dma_spread_pct = _safe_float(((current_price - dma50) / dma50 * 100.0) if dma50 > 0 else 0.0, 0.0)

    rsi_series = calculate_rsi_series(close, period=14)
    rsi = round(_safe_float(rsi_series.iloc[-1], 50.0), 1)

    if "High" in clean_history.columns:
        high_col = pd.to_numeric(clean_history["High"], errors="coerce").dropna()
        high_col = high_col[high_col.map(lambda v: math.isfinite(float(v)))]
        high_6m = _safe_float(high_col.max(), current_price) if not high_col.empty else _safe_float(close.max(), current_price)
    else:
        high_6m = _safe_float(close.max(), current_price)

    if "Low" in clean_history.columns:
        low_col = pd.to_numeric(clean_history["Low"], errors="coerce").dropna()
        low_col = low_col[low_col.map(lambda v: math.isfinite(float(v)))]
        low_6m = _safe_float(low_col.min(), current_price) if not low_col.empty else _safe_float(close.min(), current_price)
    else:
        low_6m = _safe_float(close.min(), current_price)

    drawdown_pct = _safe_float(((current_price - high_6m) / high_6m * 100.0) if high_6m > 0 else 0.0, 0.0)

    avg_vol_20 = _safe_float(volume.tail(20).mean(), 0.0) if len(volume) > 0 else 0.0
    latest_vol = _safe_float(volume.iloc[-1], 0.0) if len(volume) > 0 else 0.0
    vol_ratio = round(_safe_float((latest_vol / avg_vol_20) if avg_vol_20 > 0 else 1.0, 1.0), 2)

    # Normalize volume into 10-100 visual bar scale while keeping raw numbers clean
    max_vol = _safe_float(volume.max(), 0.0) if len(volume) > 0 else 0.0
    if max_vol <= 0:
        max_vol = 1.0

    history_series = []
    for idx in range(len(close)):
        ts = close.index[idx]
        date_label = ts.strftime("%b %d") if hasattr(ts, "strftime") else f"Day {idx + 1}"
        raw_vol = _safe_float(volume.iloc[idx], 0.0)
        norm_vol = int(max(12, min(100, (raw_vol / max_vol) * 100))) if max_vol > 0 else 40
        p_val = _safe_float(close.iloc[idx], current_price)
        sma_val = _safe_float(sma50_series.iloc[idx], p_val)
        rsi_val = _safe_float(rsi_series.iloc[idx], 50.0)

        history_series.append({
            "idx": idx,
            "time": date_label,
            "price": round(p_val, 2),
            "sma50": round(sma_val, 2),
            "rsi": round(rsi_val, 1),
            "volume": norm_vol,
        })

    return {
        "current_price": current_price,
        "prev_close": prev_close,
        "pct_change": round(pct_change, 2),
        "change_pct_str": change_pct_str,
        "dma50": dma50,
        "dma_spread_pct": round(dma_spread_pct, 2),
        "rsi": rsi,
        "high_6m": round(high_6m, 2),
        "low_6m": round(low_6m, 2),
        "drawdown_pct": round(drawdown_pct, 2),
        "vol_ratio": vol_ratio,
        "history_series": history_series,
    }
