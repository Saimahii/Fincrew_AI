"""
FinCrew AI — Real NumPy Monte Carlo Geometric Brownian Motion (GBM) Forecast Engine
Calibrates empirical daily drift (mu) and volatility (sigma) directly from an asset's
verified historical closing price series and simulates stochastic future price paths.
"""

from typing import List, Dict, Any, Optional
import numpy as np


def run_monte_carlo_gbm(
    history_series: List[Dict[str, Any]],
    horizon_days: int = 90,
    simulations: int = 500,
    seed: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Runs a vectorized Geometric Brownian Motion Monte Carlo simulation:
        S_{t+1} = S_t * exp((mu - 0.5 * sigma^2) * dt + sigma * sqrt(dt) * Z)
    using daily log returns extracted from `history_series` (each item has a `price` key).
    """
    horizon_days = max(5, min(252, int(horizon_days)))
    simulations = max(50, min(2000, int(simulations)))

    prices = [
        float(pt["price"])
        for pt in (history_series or [])
        if pt and pt.get("price") is not None and float(pt["price"]) > 0
    ]

    if len(prices) < 5:
        spot = prices[-1] if prices else 0.0
        return {
            "method": "Geometric Brownian Motion (Insufficient History)",
            "hasSufficientHistory": False,
            "spotPrice": round(spot, 2),
            "horizonDays": horizon_days,
            "simulations": 0,
            "annualizedDriftPct": 0.0,
            "annualizedVolatilityPct": 0.0,
            "p10Target": round(spot, 2),
            "p50Target": round(spot, 2),
            "p90Target": round(spot, 2),
            "expectedTarget": round(spot, 2),
            "upsideProbabilityPct": 50.0,
            "fanSeries": [],
        }

    price_arr = np.asarray(prices, dtype=np.float64)
    log_returns = np.diff(np.log(price_arr))

    # Daily empirical mean and standard deviation (ddof=1 for unbiased sample std)
    mu_daily = float(np.mean(log_returns))
    sigma_daily = float(np.std(log_returns, ddof=1)) if len(log_returns) > 1 else 0.015
    # Guard against degenerate zero-variance series
    sigma_daily = max(sigma_daily, 1e-4)

    spot = float(price_arr[-1])
    rng = np.random.default_rng(seed)

    # Vectorized GBM paths: shape (simulations, horizon_days)
    z = rng.standard_normal((simulations, horizon_days))
    drift_step = mu_daily - 0.5 * (sigma_daily ** 2)
    step_multipliers = np.exp(drift_step + sigma_daily * z)
    cum_multipliers = np.cumprod(step_multipliers, axis=1)

    # Prepend day 0 (spot price) so index 0 is today
    paths = np.empty((simulations, horizon_days + 1), dtype=np.float64)
    paths[:, 0] = spot
    paths[:, 1:] = spot * cum_multipliers

    p10_curve = np.percentile(paths, 10, axis=0)
    p50_curve = np.percentile(paths, 50, axis=0)
    p90_curve = np.percentile(paths, 90, axis=0)

    terminal = paths[:, -1]
    upside_prob = float(np.mean(terminal > spot) * 100.0)
    expected_target = float(np.mean(terminal))

    # Downsample curve cleanly to <= 30 evenly spaced checkpoints for compact JSON & SVG rendering
    sample_count = min(horizon_days + 1, 30)
    sample_indices = np.unique(np.linspace(0, horizon_days, sample_count, dtype=int))
    fan_series = [
        {
            "day": int(day_idx),
            "label": "Today" if int(day_idx) == 0 else f"D+{int(day_idx)}",
            "p10": round(float(p10_curve[day_idx]), 2),
            "p50": round(float(p50_curve[day_idx]), 2),
            "p90": round(float(p90_curve[day_idx]), 2),
        }
        for day_idx in sample_indices
    ]

    annualized_drift_pct = round(mu_daily * 252.0 * 100.0, 2)
    annualized_vol_pct = round(sigma_daily * np.sqrt(252.0) * 100.0, 2)

    return {
        "method": "NumPy Monte Carlo Geometric Brownian Motion (GBM)",
        "hasSufficientHistory": True,
        "spotPrice": round(spot, 2),
        "horizonDays": horizon_days,
        "simulations": simulations,
        "sampleSessions": len(prices),
        "annualizedDriftPct": annualized_drift_pct,
        "annualizedVolatilityPct": annualized_vol_pct,
        "p10Target": round(float(p10_curve[-1]), 2),
        "p50Target": round(float(p50_curve[-1]), 2),
        "p90Target": round(float(p90_curve[-1]), 2),
        "expectedTarget": round(expected_target, 2),
        "upsideProbabilityPct": round(upside_prob, 1),
        "fanSeries": fan_series,
    }
