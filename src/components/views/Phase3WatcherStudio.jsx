import React, { useState } from 'react';
import {
  Radio,
  Bell,
  Sliders,
  Play,
  Square,
  AlertTriangle,
  Clock,
  RefreshCw,
  Anchor,
  Activity
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { SpotlightCard } from '../ui/SpotlightCard';
import { useLiveWatcher } from '../../hooks/useLiveWatcher';

export const Phase3WatcherStudio = () => {
  const {
    activeTicker,
    tickerData,
    fetchLiveMarketData,
    parsePriceNumber,
    addEvent,
    speakFinley
  } = useFinCrew();

  const [priceThreshold, setPriceThreshold] = useState(3.0);
  const [sentimentThreshold, setSentimentThreshold] = useState(15);
  const [pollIntervalSec, setPollIntervalSec] = useState(30);

  const {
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
  } = useLiveWatcher({
    activeTicker,
    tickerData,
    fetchLiveMarketData,
    parsePriceNumber,
    priceThreshold,
    sentimentThreshold,
    pollIntervalSec,
    addEvent,
    speakFinley,
  });

  const currency = String(tickerData?.price || '').includes('₹') ? '₹' : '$';
  const isBreached = Math.abs(liveDeltaPct) >= priceThreshold;

  return (
    <div className="w-full space-y-6 select-text">

      {/* Top Banner */}
      <SpotlightCard className="p-6">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl border ${
              isRadarRunning
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
            }`}>
              <Radio className={`w-6 h-6 ${isRadarRunning ? 'animate-ping' : 'animate-pulse'}`} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold font-mono text-slate-100">
                  Phase 3 — Continuous 24/7 Watcher &amp; Proactive Alert Engine
                </h2>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                  isRadarRunning
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-zinc-900 text-zinc-400 border-zinc-700'
                }`}>
                  {isRadarRunning ? `LIVE RADAR ON (${pollIntervalSec}s)` : 'STANDBY'}
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-sans mt-0.5">
                Stateful live delta scanner for <strong className="text-slate-200">{activeTicker}</strong> preventing alert fatigue by firing strictly on true material breaches.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={toggleRadar}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold transition-all shadow-md ${
                isRadarRunning
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200'
                  : 'bg-gradient-to-r from-emerald-400 to-emerald-600 text-slate-950 hover:from-emerald-300 hover:to-emerald-500'
              }`}
            >
              {isRadarRunning ? <Square className="w-3.5 h-3.5 fill-rose-300" /> : <Play className="w-3.5 h-3.5 fill-slate-950" />}
              <span>{isRadarRunning ? 'Stop Live Radar' : 'Start Live Radar'}</span>
            </button>

            <button
              onClick={runLiveScan}
              disabled={isScanningNow}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-mono font-bold bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-slate-200 transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${isScanningNow ? 'animate-spin' : ''}`} />
              <span>{isScanningNow ? 'Scanning...' : 'Scan Now'}</span>
            </button>

            <button
              onClick={simulateShock}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 transition-all shadow-md"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-purple-400" />
              <span>Simulate Shock</span>
            </button>
          </div>
        </div>
      </SpotlightCard>

      {/* Live Baseline & Delta Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SpotlightCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>Locked Baseline ({activeTicker})</span>
            <button
              onClick={lockBaselineNow}
              title="Relock baseline to current live price"
              className="text-amber-300 hover:underline flex items-center gap-1"
            >
              <Anchor className="w-3 h-3" />
              <span>Relock</span>
            </button>
          </div>
          <div className="text-lg font-extrabold font-mono text-slate-100">
            {currency}{baseline.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <span className="text-[10px] font-mono text-zinc-500">Locked at {baseline.lockedAt}</span>
        </SpotlightCard>

        <SpotlightCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>Live Delta vs. Baseline</span>
            <Activity className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className={`text-lg font-extrabold font-mono ${
            isBreached ? 'text-rose-400 animate-pulse' : liveDeltaPct >= 0 ? 'text-emerald-400' : 'text-amber-300'
          }`}>
            {liveDeltaPct >= 0 ? '+' : ''}{liveDeltaPct.toFixed(2)}%
          </div>
          <span className="text-[10px] font-mono text-zinc-500">
            Guard: ±{priceThreshold}% | Sentiment Δ: {liveSentimentDelta >= 0 ? '+' : ''}{liveSentimentDelta}%
          </span>
        </SpotlightCard>

        <SpotlightCard className="p-4 space-y-1">
          <span className="text-[10px] font-mono text-zinc-400 block">Live Quote</span>
          <div className="text-lg font-extrabold font-mono text-amber-300">{tickerData.price}</div>
          <span className="text-[10px] font-mono text-zinc-500">
            RSI-14: {tickerData.rsi} • Sentiment: {tickerData.sentiment}%
          </span>
        </SpotlightCard>

        <SpotlightCard className="p-4 space-y-1">
          <span className="text-[10px] font-mono text-zinc-400 block">Telemetry Scans</span>
          <div className="text-lg font-extrabold font-mono text-cyan-300">{scanCount} Checks</div>
          <span className="text-[10px] font-mono text-zinc-500">Last Scan: {lastScanTime}</span>
        </SpotlightCard>
      </div>

      {/* Main Watcher Settings & Live Feed Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Watcher Threshold Configuration Card */}
        <SpotlightCard className="p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
            <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-purple-400" />
              Materiality Threshold Trigger Setup
            </h3>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono border ${
              isRadarRunning
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
            }`}>
              {isRadarRunning ? 'Polling Live' : 'Ready'}
            </span>
          </div>

          {/* Price Delta Slider */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-zinc-300">Price Movement Trigger Delta:</span>
              <span className="text-purple-300 font-bold">±{priceThreshold}%</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="10.0"
              step="0.5"
              value={priceThreshold}
              onChange={(e) => setPriceThreshold(Number(e.target.value))}
              className="w-full accent-purple-400 cursor-pointer h-2 bg-zinc-800 rounded-lg"
            />
          </div>

          {/* Sentiment Delta Slider */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-zinc-300">Sentiment Shift Trigger Delta:</span>
              <span className="text-purple-300 font-bold">±{sentimentThreshold}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="40"
              step="5"
              value={sentimentThreshold}
              onChange={(e) => setSentimentThreshold(Number(e.target.value))}
              className="w-full accent-purple-400 cursor-pointer h-2 bg-zinc-800 rounded-lg"
            />
          </div>

          {/* Live Polling Interval Selector */}
          <div className="space-y-2">
            <span className="text-xs font-mono text-zinc-300 block">Live Exchange Polling Frequency:</span>
            <div className="grid grid-cols-3 gap-2 text-xs font-mono">
              {[
                { label: 'Every 15 Secs', sec: 15 },
                { label: 'Every 30 Secs', sec: 30 },
                { label: 'Every 60 Secs', sec: 60 },
              ].map((opt) => (
                <button
                  key={opt.sec}
                  onClick={() => setPollIntervalSec(opt.sec)}
                  className={`p-2.5 rounded-xl border text-center transition-all ${
                    pollIntervalSec === opt.sec
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 font-bold shadow-sm'
                      : 'bg-black/60 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </SpotlightCard>

        {/* Live Watcher Alerts Feed */}
        <SpotlightCard className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
            <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Bell className="w-4 h-4 text-purple-400" />
              Proactive Material Alerts Log
            </h3>
            <span className="text-[10px] font-mono text-zinc-400">Zero Alert Fatigue</span>
          </div>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {activeAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-3.5 rounded-xl border transition-all space-y-1.5 ${
                  alert.triggered
                    ? 'bg-purple-950/25 border-purple-500/40 text-purple-200 shadow-sm'
                    : 'bg-black/60 border-zinc-800 text-zinc-400'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className={`font-bold ${alert.triggered ? 'text-rose-300' : 'text-purple-300'}`}>
                    {alert.type}
                  </span>
                  <span className="text-zinc-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {alert.time}
                  </span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed font-sans">{alert.msg}</p>
              </div>
            ))}
          </div>
        </SpotlightCard>

      </div>

    </div>
  );
};
