/**
 * FinCrew AI — Historical Chart Series Builder
 * Uses authentic yfinance OHLCV history when available from the FastAPI backend,
 * with a clean deterministic offline fallback when the backend is disconnected.
 */

const TIMEFRAME_LIMITS = {
  '1D': 10,
  '1W': 7,
  '1M': 22,
  '3M': 65,
  '6M': 130,
  '1Y': 130,
};

export const buildChartSeries = (tickerData, timeframe = '1M') => {
  const realHistory = tickerData?.history;

  // 1. Real Exchange OHLCV History from backend/quant_engine.py
  if (Array.isArray(realHistory) && realHistory.length >= 2) {
    const limit = TIMEFRAME_LIMITS[timeframe] || 22;
    const sliced = realHistory.slice(-Math.min(limit, realHistory.length));
    const reindexed = sliced.map((pt, i) => ({
      ...pt,
      idx: i,
    }));
    return {
      data: reindexed,
      isLiveHistory: true,
    };
  }

  // 2. Deterministic Offline Fallback (only used when backend is offline)
  const pointsCount = timeframe === '1D' ? 20 : timeframe === '1W' ? 14 : timeframe === '1M' ? 24 : 45;
  const basePrice = parseFloat(String(tickerData?.price || '150').replace(/[^0-9.]/g, '')) || 150;
  const baseRsi = parseFloat(String(tickerData?.rsi || '55')) || 55;
  const isPositive = !String(tickerData?.change || '+0%').startsWith('-');

  let current = basePrice * (isPositive ? 0.92 : 1.08);
  const stepTrend = (basePrice - current) / Math.max(1, pointsCount - 1);
  const data = [];

  for (let i = 0; i < pointsCount; i++) {
    // Deterministic wave so switching hover/re-render doesn't jump randomly
    const wave = Math.sin(i * 0.75) * (basePrice * 0.012) + Math.cos(i * 0.4) * (basePrice * 0.008);
    const pointPrice = i === pointsCount - 1 ? basePrice : Math.max(1, current + stepTrend * i + wave);
    const sma = pointPrice * (0.985 + Math.sin(i / 6) * 0.01);
    const rsiVal = Math.min(85, Math.max(20, baseRsi + Math.sin(i / 3) * 10));
    const vol = Math.round(45 + Math.abs(Math.sin(i * 1.1)) * 45);

    data.push({
      idx: i,
      time: timeframe === '1D' ? `${9 + Math.floor(i * 0.35)}:${(i * 15) % 60 === 0 ? '00' : (i * 15) % 60}` : `Day ${i + 1}`,
      price: Number(pointPrice.toFixed(2)),
      sma50: Number(sma.toFixed(2)),
      rsi: Number(rsiVal.toFixed(1)),
      volume: vol,
    });
  }

  return {
    data,
    isLiveHistory: false,
  };
};
