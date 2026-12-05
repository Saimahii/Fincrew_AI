"""
FinCrew AI — Quantitative Analytics & Historical Series Engine
Handles vectorized Pandas calculations for RSI-14, 50-DMA, volatility/drawdown,
volume ratio, and real historical OHLCV series extraction from yfinance.
"""

import pandas as pd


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
    val = rsi_series.iloc[-1]
    return round(float(val), 1) if not pd.isna(val) else 50.0


def compute_market_metrics(history: pd.DataFrame) -> dict:
    """
    Extracts verified technical metrics and historical chart points from a yfinance DataFrame.
    Returns safe defaults if the DataFrame is empty.
    """
    if history is None or history.empty:
        return {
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

    close = history["Close"].astype(float)
    volume = history["Volume"].astype(float) if "Volume" in history.columns else pd.Series([0.0] * len(close), index=close.index)

    current_price = float(close.iloc[-1])
    prev_close = float(close.iloc[-2]) if len(close) >= 2 else current_price
    pct_change = ((current_price - prev_close) / prev_close * 100.0) if prev_close > 0 else 0.0
    change_pct_str = f"+{pct_change:.2f}%" if pct_change >= 0 else f"{pct_change:.2f}%"

    sma50_series = close.rolling(window=50, min_periods=1).mean()
    dma50 = float(sma50_series.iloc[-1])
    dma_spread_pct = ((current_price - dma50) / dma50 * 100.0) if dma50 > 0 else 0.0

    rsi_series = calculate_rsi_series(close, period=14)
    rsi = round(float(rsi_series.iloc[-1]), 1)

    high_6m = float(history["High"].max()) if "High" in history.columns else float(close.max())
    low_6m = float(history["Low"].min()) if "Low" in history.columns else float(close.min())
    drawdown_pct = ((current_price - high_6m) / high_6m * 100.0) if high_6m > 0 else 0.0

    avg_vol_20 = float(volume.tail(20).mean()) if len(volume) > 0 else 0.0
    latest_vol = float(volume.iloc[-1]) if len(volume) > 0 else 0.0
    vol_ratio = round(latest_vol / avg_vol_20, 2) if avg_vol_20 > 0 else 1.0

    # Normalize volume into 10-100 visual bar scale while keeping raw numbers clean
    max_vol = float(volume.max()) if len(volume) > 0 and float(volume.max()) > 0 else 1.0

    history_series = []
    for idx in range(len(close)):
        ts = close.index[idx]
        date_label = ts.strftime("%b %d") if hasattr(ts, "strftime") else f"Day {idx + 1}"
        raw_vol = float(volume.iloc[idx]) if not pd.isna(volume.iloc[idx]) else 0.0
        norm_vol = int(max(12, min(100, (raw_vol / max_vol) * 100))) if max_vol > 0 else 40

        history_series.append({
            "idx": idx,
            "time": date_label,
            "price": round(float(close.iloc[idx]), 2),
            "sma50": round(float(sma50_series.iloc[idx]), 2),
            "rsi": round(float(rsi_series.iloc[idx]), 1),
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
