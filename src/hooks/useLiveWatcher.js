import { useState, useEffect, useRef, useCallback } from 'react';
import { sound } from '../utils/soundEffects';
import { ENV } from '../config/env';

/**
 * FinCrew AI — Phase 3 Stateful Live Watcher Hook
 * Syncs baseline rules and alerts with FastAPI + SQLAlchemy persistence when online,
 * runs real server-side WatcherAgent scans via POST /api/watcher/scan/{symbol},
 * and falls back cleanly to client-side delta evaluation if backend is offline.
 */
export const useLiveWatcher = ({
  activeTicker,
  tickerData,
  fetchLiveMarketData,
  parsePriceNumber,
  priceThreshold,
  sentimentThreshold,
  pollIntervalSec,
  addEvent,
  speakFinley,
}) => {
  const [isRadarRunning, setIsRadarRunning] = useState(false);
  const [isScanningNow, setIsScanningNow] = useState(false);
  const [scanCount, setScanCount] = useState(0);
  const [lastScanTime, setLastScanTime] = useState('Not scanned yet');
  const [liveDeltaPct, setLiveDeltaPct] = useState(0);
  const [liveSentimentDelta, setLiveSentimentDelta] = useState(0);

  const [baseline, setBaseline] = useState(() => ({
    symbol: activeTicker,
    price: parsePriceNumber(tickerData?.price),
    sentiment: Number(tickerData?.sentiment || 70),
    lockedAt: new Date().toLocaleTimeString(),
  }));

  const [activeAlerts, setActiveAlerts] = useState([
    {
      id: 1,
      time: new Date().toLocaleTimeString(),
      type: 'Baseline Locked',
      msg: `Watcher baseline initialized for ${activeTicker} at ${tickerData?.price || 'live price'}. Ready for live delta polling.`,
      triggered: false,
    },
  ]);

  // Keep latest thresholds & baseline in refs for clean interval callbacks
  const baselineRef = useRef(baseline);
  const thresholdsRef = useRef({ priceThreshold, sentimentThreshold, pollIntervalSec });
  baselineRef.current = baseline;
  thresholdsRef.current = { priceThreshold, sentimentThreshold, pollIntervalSec };

  const persistWatcherRule = useCallback(async (symbol, basePrice, baseSentiment, activeFlag) => {
    if (!basePrice || basePrice <= 0) return;
    try {
      const { priceThreshold: pThresh, sentimentThreshold: sThresh, pollIntervalSec: pollSec } = thresholdsRef.current;
      await fetch(`${ENV.API_BASE_URL}/api/watcher/rules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol,
          baselinePrice: Number(basePrice),
          baselineSentiment: Math.round(Number(baseSentiment) || 70),
          priceThreshold: Number(pThresh),
          sentimentThreshold: Math.round(Number(sThresh)),
          pollIntervalSec: Math.round(Number(pollSec)),
          isActive: Boolean(activeFlag),
        }),
      });
    } catch (e) {}
  }, []);

  // Load persisted rule & alerts from backend when switching ticker (with seamless local fallback)
  useEffect(() => {
    let cancelled = false;
    const newPrice = parsePriceNumber(tickerData?.price);
    const newSentiment = Number(tickerData?.sentiment || 70);
    setBaseline({
      symbol: activeTicker,
      price: newPrice,
      sentiment: newSentiment,
      lockedAt: new Date().toLocaleTimeString(),
    });
    setLiveDeltaPct(0);
    setLiveSentimentDelta(0);
    setScanCount(0);

    (async () => {
      try {
        const [rulesRes, alertsRes] = await Promise.all([
          fetch(`${ENV.API_BASE_URL}/api/watcher/rules`),
          fetch(`${ENV.API_BASE_URL}/api/watcher/alerts?symbol=${encodeURIComponent(activeTicker)}&limit=20`),
        ]);
        if (cancelled) return;

        if (rulesRes.ok) {
          const rulesData = await rulesRes.json();
          const savedRule = (rulesData.rules || []).find((r) => r.symbol === activeTicker);
          if (savedRule && savedRule.baselinePrice > 0) {
            setBaseline({
              symbol: activeTicker,
              price: savedRule.baselinePrice,
              sentiment: savedRule.baselineSentiment,
              lockedAt: savedRule.lockedAt ? new Date(savedRule.lockedAt).toLocaleTimeString() : new Date().toLocaleTimeString(),
            });
          }
        }
        if (alertsRes.ok) {
          const alertsData = await alertsRes.json();
          if (Array.isArray(alertsData.alerts) && alertsData.alerts.length > 0) {
            setActiveAlerts(alertsData.alerts);
          }
        }
      } catch (e) {}
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTicker]);

  const lockBaselineNow = useCallback(() => {
    const currentPrice = parsePriceNumber(tickerData?.price);
    const currentSentiment = Number(tickerData?.sentiment || 70);
    const lockedAt = new Date().toLocaleTimeString();

    setBaseline({
      symbol: activeTicker,
      price: currentPrice,
      sentiment: currentSentiment,
      lockedAt,
    });
    setLiveDeltaPct(0);
    setLiveSentimentDelta(0);
    sound.playBeep(760);

    persistWatcherRule(activeTicker, currentPrice, currentSentiment, isRadarRunning);

    setActiveAlerts((prev) => [
      {
        id: Date.now() + Math.random(),
        time: lockedAt,
        type: 'Baseline Relocked',
        msg: `Locked fresh snapshot for ${activeTicker} at ${tickerData?.price} (Sentiment ${currentSentiment}%).`,
        triggered: false,
      },
      ...prev.slice(0, 20),
    ]);
    addEvent(3, 'Watcher Agent', `Relocked live baseline for ${activeTicker} at ${tickerData?.price}.`, 'watcher');
  }, [activeTicker, tickerData, parsePriceNumber, addEvent, persistWatcherRule, isRadarRunning]);

  const runLiveScan = useCallback(async () => {
    setIsScanningNow(true);
    try {
      const nowTime = new Date().toLocaleTimeString();
      const base = baselineRef.current;

      // Sync current rule thresholds & try authoritative server-side WatcherAgent scan first
      await persistWatcherRule(activeTicker, base.price, base.sentiment, true);
      try {
        const scanRes = await fetch(`${ENV.API_BASE_URL}/api/watcher/scan/${encodeURIComponent(activeTicker)}`, {
          method: 'POST',
        });
        if (scanRes.ok) {
          const scanBody = await scanRes.json();
          const ev = scanBody.evaluation;
          setLiveDeltaPct(Number(ev.deltaPct));
          setLiveSentimentDelta(Math.round(Number(ev.sentimentDelta)));
          setLastScanTime(nowTime);
          setScanCount((c) => c + 1);

          if (ev.breached) {
            sound.playAlert();
            addEvent(3, 'Watcher Alert', `⚠️ ${activeTicker}: ${ev.message}`, 'alert', ev.latencyMs);
            speakFinley(`Watcher alert for ${activeTicker}! ${ev.message}`);
            const alertItem = scanBody.alertSaved || {
              id: Date.now() + Math.random(),
              time: nowTime,
              type: ev.alertType,
              msg: ev.message,
              triggered: true,
            };
            setActiveAlerts((prev) => [alertItem, ...prev.slice(0, 20)]);
          } else {
            addEvent(3, 'Watcher Scan', ev.message, 'watcher', ev.latencyMs);
          }
          return;
        }
      } catch (e) {
        // Backend offline — fall through cleanly to client-side evaluation
      }

      const freshData = await fetchLiveMarketData(activeTicker);
      const freshPrice = parsePriceNumber(freshData?.price);
      const freshSentiment = Number(freshData?.sentiment || 70);

      const basePrice = base.price > 0 ? base.price : freshPrice;
      const deltaPct = basePrice > 0 ? ((freshPrice - basePrice) / basePrice) * 100 : 0;
      const sentDelta = freshSentiment - base.sentiment;

      setLiveDeltaPct(Number(deltaPct.toFixed(2)));
      setLiveSentimentDelta(Math.round(sentDelta));
      setLastScanTime(nowTime);
      setScanCount((c) => c + 1);

      const { priceThreshold: pThresh, sentimentThreshold: sThresh } = thresholdsRef.current;
      const priceBreached = Math.abs(deltaPct) >= pThresh;
      const sentBreached = Math.abs(sentDelta) >= sThresh;

      if (priceBreached || sentBreached) {
        sound.playAlert();
        const reason = priceBreached
          ? `Live price delta (${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(2)}%) breached ±${pThresh}% threshold!`
          : `Live sentiment shift (${sentDelta >= 0 ? '+' : ''}${sentDelta}%) breached ±${sThresh}% threshold!`;

        addEvent(3, 'Watcher Alert', `⚠️ ${activeTicker}: ${reason}`, 'alert');
        speakFinley(`Watcher alert for ${activeTicker}! ${reason}`);

        setActiveAlerts((prev) => [
          {
            id: Date.now() + Math.random(),
            time: nowTime,
            type: priceBreached ? 'Live Price Breach' : 'Live Sentiment Breach',
            msg: `${activeTicker} at ${freshData.price}: ${reason}`,
            triggered: true,
          },
          ...prev.slice(0, 20),
        ]);
      } else {
        addEvent(
          3,
          'Watcher Scan',
          `${activeTicker} checked at ${freshData.price} (Δ ${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(2)}% — within ±${pThresh}% guard).`,
          'watcher'
        );
      }
    } catch (err) {
      console.warn('Watcher poll notice:', err);
    } finally {
      setIsScanningNow(false);
    }
  }, [activeTicker, fetchLiveMarketData, parsePriceNumber, addEvent, speakFinley, persistWatcherRule]);

  // Real Background Polling Timer (cleans up automatically on stop or unmount)
  useEffect(() => {
    if (!isRadarRunning) return;

    runLiveScan();
    const intervalId = setInterval(() => {
      runLiveScan();
    }, Math.max(10, pollIntervalSec) * 1000);

    return () => clearInterval(intervalId);
  }, [isRadarRunning, pollIntervalSec, runLiveScan]);

  const toggleRadar = useCallback(() => {
    setIsRadarRunning((prev) => {
      const next = !prev;
      const base = baselineRef.current;
      persistWatcherRule(activeTicker, base.price, base.sentiment, next);
      if (next) {
        sound.playSuccess();
        addEvent(3, 'Watcher Agent', `Live 24/7 Radar STARTED for ${activeTicker} (polling every ${pollIntervalSec}s).`, 'success');
      } else {
        sound.playWhoosh();
        addEvent(3, 'Watcher Agent', `Live Radar PAUSED for ${activeTicker}.`, 'info');
      }
      return next;
    });
  }, [activeTicker, pollIntervalSec, addEvent, persistWatcherRule]);

  const simulateShock = useCallback(() => {
    sound.playAlert();
    const shockPct = Number((priceThreshold + 1.15).toFixed(2));
    const nowTime = new Date().toLocaleTimeString();
    const shockAlert = `⚠️ SIMULATED SHOCK (${activeTicker}): Rapid price surge (+${shockPct}%) breached materiality threshold (±${priceThreshold}%).`;

    setLiveDeltaPct(shockPct);
    addEvent(3, 'Watcher Agent', shockAlert, 'alert');
    speakFinley(`Watcher alert triggered for ${activeTicker}! An anomalous price move of plus ${shockPct} percent crossed your ${priceThreshold} percent threshold.`);

    // Persist simulated alert to DB if online
    fetch(`${ENV.API_BASE_URL}/api/watcher/alerts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symbol: activeTicker,
        type: 'Simulated Shock Breach',
        msg: `${activeTicker} surged +${shockPct}%, exceeding configured materiality threshold (±${priceThreshold}%).`,
        deltaPct: shockPct,
        triggered: true,
      }),
    }).catch(() => {});

    setActiveAlerts((prev) => [
      {
        id: Date.now() + Math.random(),
        time: nowTime,
        type: 'Simulated Shock Breach',
        msg: `${activeTicker} surged +${shockPct}%, exceeding configured materiality threshold (±${priceThreshold}%).`,
        triggered: true,
      },
      ...prev.slice(0, 20),
    ]);
  }, [activeTicker, priceThreshold, addEvent, speakFinley]);

  return {
    isRadarRunning,
    isScanningNow,
    scanCount,
    lastScanTime,
    baseline,
    liveDeltaPct,
    liveSentimentDelta,
    activeAlerts,
    toggleRadar,
    lockBaselineNow,
    runLiveScan,
    simulateShock,
  };
};
