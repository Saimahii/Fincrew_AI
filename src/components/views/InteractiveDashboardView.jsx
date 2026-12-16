import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  ShieldCheck, 
  Cpu, 
  Zap, 
  Sliders, 
  ArrowUpRight
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';
import { SpotlightCard } from '../ui/SpotlightCard';
import { AnimatedCounter } from '../ui/AnimatedCounter';
import { buildChartSeries } from '../../utils/chartBuilder';
import { ENV } from '../../config/env';

export const InteractiveDashboardView = () => {
  const { tickerData, activeTicker, confidenceScore, retryLoopActive, isLiveConnected } = useFinCrew();

  const [timeframe, setTimeframe] = useState('1M');
  const [showSMA50, setShowSMA50] = useState(true);
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [crosshairPos, setCrosshairPos] = useState(null);
  
  const [revenueGrowthSim, setRevenueGrowthSim] = useState(18);
  const [marginDeltaSim, setMarginDeltaSim] = useState(2.5);
  const [monteCarlo, setMonteCarlo] = useState(null);
  const [mcLoading, setMcLoading] = useState(false);

  const svgContainerRef = useRef(null);

  // Fetch genuine NumPy Monte Carlo GBM forecast from backend for the active ticker
  useEffect(() => {
    let cancelled = false;
    setMcLoading(true);
    fetch(`${ENV.API_BASE_URL}/api/forecast/${encodeURIComponent(activeTicker)}?days=90&simulations=500`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) {
          setMonteCarlo(data && data.hasSufficientHistory ? data : null);
        }
      })
      .catch(() => {
        if (!cancelled) setMonteCarlo(null);
      })
      .finally(() => {
        if (!cancelled) setMcLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTicker, isLiveConnected]);

  const { data: chartData, isLiveHistory } = useMemo(
    () => buildChartSeries(tickerData, timeframe),
    [tickerData, timeframe]
  );

  const minPrice = Math.min(...chartData.map(d => d.price));
  const maxPrice = Math.max(...chartData.map(d => d.price));
  const priceRange = maxPrice - minPrice || 1;

  const svgWidth = 800;
  const svgHeight = 240;

  const getSvgY = (val) => {
    return svgHeight - ((val - minPrice) / priceRange) * (svgHeight - 50) - 25;
  };

  const getSvgX = (idx) => {
    return (idx / (chartData.length - 1)) * (svgWidth - 40) + 20;
  };

  const pricePathD = chartData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(i)} ${getSvgY(d.price)}`).join(' ');
  const smaPathD = chartData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(i)} ${getSvgY(d.sma50)}`).join(' ');
  const areaPathD = `${pricePathD} L ${getSvgX(chartData.length - 1)} ${svgHeight} L ${getSvgX(0)} ${svgHeight} Z`;

  // Scenario Simulator Target Price Calculation
  const simulatedTargetPrice = useMemo(() => {
    const base = parseFloat(tickerData.price.replace(/[^0-9.]/g, '')) || 150;
    const factor = 1 + (revenueGrowthSim * 0.01) + (marginDeltaSim * 0.015);
    return (base * factor).toFixed(2);
  }, [tickerData.price, revenueGrowthSim, marginDeltaSim]);

  const currencySymbol = tickerData.price.includes('₹') ? '₹' : '$';

  // Handle magnetic mousemove across SVG
  const handleSvgMouseMove = (e) => {
    if (!svgContainerRef.current) return;
    const rect = svgContainerRef.current.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const normX = Math.max(0, Math.min(1, clientX / rect.width));
    const closestIdx = Math.round(normX * (chartData.length - 1));
    const point = chartData[closestIdx];
    if (point) {
      setHoveredPoint(point);
      setCrosshairPos({
        x: getSvgX(closestIdx),
        y: getSvgY(point.price),
      });
    }
  };

  return (
    <div className="w-full space-y-6">
      
      {/* Top 4 Key Stat Tiles with Mouse Spotlight */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Stat 1: Live Price */}
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono text-zinc-400">Current Asset Price</span>
            <span className="p-2 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/20">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono text-slate-100">
            {currencySymbol}<AnimatedCounter value={tickerData.price} decimals={2} />
          </div>
          <span className="text-xs font-bold font-mono text-emerald-400 mt-1 inline-block">
            {tickerData.change} (Live Exchange)
          </span>
        </SpotlightCard>

        {/* Stat 2: Fact-Check Veracity */}
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono text-zinc-400">Fact-Check Veracity</span>
            <span className="p-2 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/20">
              <ShieldCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono text-amber-300">
            <AnimatedCounter value={confidenceScore} suffix="%" decimals={1} />
          </div>
          <span className="text-xs font-mono text-zinc-400 mt-1 inline-block">
            Zero Contradictions Verified
          </span>
        </SpotlightCard>

        {/* Stat 3: 14-Day RSI */}
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono text-zinc-400">14-Day RSI Momentum</span>
            <span className="p-2 rounded-xl bg-blue-500/10 text-blue-300 border border-blue-500/20">
              <Activity className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono text-blue-300">
            <AnimatedCounter value={tickerData.rsi} decimals={1} />
          </div>
          <span className="text-xs font-mono text-zinc-400 mt-1 inline-block">
            {parseFloat(tickerData.rsi) > 70 ? 'Overbought Zone' : parseFloat(tickerData.rsi) < 30 ? 'Oversold Zone' : 'Balanced Range'}
          </span>
        </SpotlightCard>

        {/* Stat 4: Market Cap */}
        <SpotlightCard className="p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono text-zinc-400">Market Cap / 50-DMA</span>
            <span className="p-2 rounded-xl bg-purple-500/10 text-purple-300 border border-purple-500/20">
              <Zap className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold font-mono text-purple-300">{tickerData.marketCap}</div>
          <span className="text-xs font-mono text-zinc-400 mt-1 inline-block">
            50-DMA: {tickerData.dma50}
          </span>
        </SpotlightCard>

      </div>

      {/* Main Interactive Technical Price & Indicator Chart */}
      <SpotlightCard className="p-5 sm:p-7 space-y-4">
        
        {/* Chart Header & Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800">
          <div>
            <h2 className="text-base font-extrabold font-mono text-slate-100 flex items-center gap-2 flex-wrap">
              <BarChart3 className="w-4 h-4 text-amber-400" />
              <span>{activeTicker} Interactive Technical Chart &amp; Momentum Oscillators</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                isLiveHistory
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              }`}>
                {isLiveHistory ? 'LIVE EXCHANGE OHLCV' : 'OFFLINE FALLBACK SERIES'}
              </span>
            </h2>
            <p className="text-xs text-zinc-400 font-sans mt-0.5">
              {isLiveHistory
                ? `Authentic ${chartData.length}-session historical series fetched via yfinance & vectorized Pandas.`
                : 'Backend offline — displaying deterministic fallback trend anchored to last verified price.'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                sound.playBeep(700);
                setShowSMA50(!showSMA50);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-all border ${
                showSMA50
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold'
                  : 'bg-black/60 text-zinc-500 border-zinc-800'
              }`}
            >
              SMA 50
            </button>

            <div className="flex items-center gap-1 bg-black/80 p-1 rounded-xl border border-zinc-800 font-mono text-xs">
              {['1W', '1M', '3M', '6M'].map((tf) => (
                <button
                  key={tf}
                  onClick={() => {
                    sound.playBeep(800);
                    setTimeframe(tf);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    timeframe === tf
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-extrabold shadow-[0_0_12px_rgba(212,175,55,0.6)]'
                      : 'text-zinc-400 hover:text-amber-200'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Hover Readout Bar */}
        <div className="h-7 flex items-center justify-between text-xs font-mono text-zinc-400 px-3 bg-black/60 rounded-xl border border-zinc-800/80">
          {hoveredPoint ? (
            <div className="flex items-center gap-4 text-slate-200">
              <span>Time: <strong className="text-amber-300">{hoveredPoint.time}</strong></span>
              <span>Price: <strong className="text-emerald-400">{currencySymbol}{hoveredPoint.price.toFixed(2)}</strong></span>
              {showSMA50 && <span>SMA 50: <strong className="text-amber-200">{currencySymbol}{hoveredPoint.sma50.toFixed(2)}</strong></span>}
              <span>RSI: <strong className="text-blue-300">{hoveredPoint.rsi.toFixed(1)}</strong></span>
            </div>
          ) : (
            <span>Move cursor over graph for interactive magnetic inspection</span>
          )}
          <span className="text-[10px] text-zinc-500 font-mono hidden sm:inline">Engine: Pandas + NumPy + yfinance</span>
        </div>

        {/* Interactive Magnetic SVG Chart */}
        <div 
          ref={svgContainerRef}
          onMouseMove={handleSvgMouseMove}
          onMouseLeave={() => {
            setHoveredPoint(null);
            setCrosshairPos(null);
          }}
          className="w-full overflow-hidden relative bg-black/50 rounded-2xl p-2 border border-zinc-800/80 cursor-crosshair"
        >
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-64 overflow-visible"
          >
            <defs>
              <linearGradient id="goldAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E6C36A" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#E6C36A" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Grid Lines */}
            {[0.25, 0.5, 0.75].map((ratio) => (
              <line
                key={ratio}
                x1="0"
                y1={svgHeight * ratio}
                x2={svgWidth}
                y2={svgHeight * ratio}
                stroke="#181824"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
            ))}

            {/* Volume Bars */}
            {chartData.map((d, i) => {
              const x = getSvgX(i);
              const barHeight = (d.volume / 100) * 45;
              return (
                <rect
                  key={i}
                  x={x - 4}
                  y={svgHeight - barHeight}
                  width="8"
                  height={barHeight}
                  fill="#27273A"
                  opacity="0.4"
                  rx="1.5"
                />
              );
            })}

            {/* Price Area Fill */}
            <path d={areaPathD} fill="url(#goldAreaGradient)" />

            {/* SMA 50 Line */}
            {showSMA50 && (
              <path
                d={smaPathD}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeDasharray="5 3"
                opacity="0.85"
              />
            )}

            {/* Main Price Line */}
            <path
              d={pricePathD}
              fill="none"
              stroke="#E6C36A"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Magnetic Crosshair */}
            {crosshairPos && (
              <g>
                <line
                  x1={crosshairPos.x}
                  y1={0}
                  x2={crosshairPos.x}
                  y2={svgHeight}
                  stroke="#E6C36A"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  opacity="0.8"
                />
                <line
                  x1={0}
                  y1={crosshairPos.y}
                  x2={svgWidth}
                  y2={crosshairPos.y}
                  stroke="#E6C36A"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  opacity="0.8"
                />
                <circle
                  cx={crosshairPos.x}
                  cy={crosshairPos.y}
                  r="6"
                  fill="#E6C36A"
                  stroke="#07070B"
                  strokeWidth="2.5"
                  className="shadow-lg"
                />
              </g>
            )}
          </svg>
        </div>

        {/* RSI Oscillator Sub-Chart */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-zinc-300 font-bold flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-400" />
              14-Day RSI Oscillator (70 Overbought / 30 Oversold)
            </span>
            <span className="text-blue-300 font-bold font-mono">Current: {tickerData.rsi}</span>
          </div>

          <div className="h-14 bg-black/60 rounded-xl border border-zinc-800 p-2 relative overflow-hidden flex items-center">
            <div className="absolute top-2 left-0 w-full h-px bg-rose-500/40 border-b border-dashed border-rose-500/60" />
            <div className="absolute bottom-2 left-0 w-full h-px bg-emerald-500/40 border-b border-dashed border-emerald-500/60" />
            
            <svg viewBox={`0 0 ${svgWidth} 40`} className="w-full h-full overflow-visible">
              <path
                d={chartData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getSvgX(i)} ${40 - ((d.rsi - 20) / 70) * 35}`).join(' ')}
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2.2"
              />
            </svg>
          </div>
        </div>

      </SpotlightCard>

      {/* Two Column Grid: Multi-Agent Telemetry & Interactive Scenario Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* 1. Multi-Agent Telemetry (Real Backend Measured Latencies) */}
        <SpotlightCard className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
            <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-amber-400" />
              Multi-Agent Orchestration Telemetry
            </h3>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono border ${
              isLiveConnected
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}>
              {isLiveConnected ? 'Finley Orchestrator: Live' : 'Backend Offline'}
            </span>
          </div>

          <div className="space-y-3">
            {Array.isArray(tickerData.agentTelemetry) && tickerData.agentTelemetry.length > 0 ? (
              tickerData.agentTelemetry.map((agent, idx) => {
                const colorMap = {
                  researcher: 'text-amber-300',
                  analyst: 'text-blue-300',
                  factchecker: retryLoopActive ? 'text-rose-400' : 'text-amber-400',
                  bull: 'text-emerald-300',
                  bear: 'text-rose-300',
                  writer: 'text-cyan-300',
                  watcher: 'text-purple-300',
                };
                return (
                  <div key={idx} className="p-3 rounded-xl bg-black/60 border border-zinc-800 flex items-center justify-between text-xs font-mono">
                    <div>
                      <span className={`font-bold ${colorMap[agent.agentId] || 'text-amber-300'} block`}>{agent.agent}</span>
                      <span className="text-[10px] text-zinc-400">{agent.task}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-200 font-bold block">{agent.latencyMs}ms</span>
                      <span className="text-[10px] text-emerald-400">{retryLoopActive && agent.agentId === 'factchecker' ? 'Looping' : agent.status}</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-4 rounded-xl bg-black/60 border border-zinc-800 text-xs font-mono text-zinc-400 text-center">
                Connect backend &amp; click <strong className="text-amber-300">Run Pipeline</strong> to measure real per-agent execution latencies.
              </div>
            )}
          </div>
        </SpotlightCard>

        {/* 2. Interactive Scenario Simulator & Real NumPy Monte Carlo GBM Forecast */}
        <SpotlightCard className="p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
            <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-amber-300 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-400" />
              Scenario Simulator &amp; Monte Carlo GBM
            </h3>
            <span className="text-[10px] font-mono text-zinc-400">
              {monteCarlo ? `${monteCarlo.simulations} Paths • ${monteCarlo.horizonDays}D` : mcLoading ? 'Simulating...' : 'Offline Sensitivity'}
            </span>
          </div>

          {monteCarlo && (
            <div className="grid grid-cols-3 gap-2 text-center font-mono">
              <div className="p-2.5 rounded-xl bg-rose-950/20 border border-rose-500/30">
                <span className="text-[9px] text-rose-300 uppercase block">P10 Bear (90D)</span>
                <span className="text-xs font-extrabold text-slate-100">{currencySymbol}{monteCarlo.p10Target.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-950/25 border border-amber-500/40">
                <span className="text-[9px] text-amber-300 uppercase block">P50 Median</span>
                <span className="text-xs font-extrabold text-amber-200">{currencySymbol}{monteCarlo.p50Target.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30">
                <span className="text-[9px] text-emerald-300 uppercase block">P90 Bull (90D)</span>
                <span className="text-xs font-extrabold text-slate-100">{currencySymbol}{monteCarlo.p90Target.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            </div>
          )}

          {monteCarlo && (
            <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 px-2.5 py-1.5 rounded-lg bg-black/60 border border-zinc-800">
              <span>Annualized Vol: <strong className="text-blue-300">{monteCarlo.annualizedVolatilityPct}%</strong></span>
              <span>Upside Prob: <strong className="text-emerald-400">{monteCarlo.upsideProbabilityPct}%</strong></span>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-zinc-300">Projected Revenue Growth:</span>
              <span className="text-amber-300 font-bold">+{revenueGrowthSim}%</span>
            </div>
            <input
              type="range"
              min="-20"
              max="60"
              value={revenueGrowthSim}
              onChange={(e) => setRevenueGrowthSim(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer h-2 bg-zinc-800 rounded-lg"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-zinc-300">Operating Margin Expansion:</span>
              <span className="text-emerald-300 font-bold">{marginDeltaSim >= 0 ? `+${marginDeltaSim}%` : `${marginDeltaSim}%`}</span>
            </div>
            <input
              type="range"
              min="-10"
              max="15"
              step="0.5"
              value={marginDeltaSim}
              onChange={(e) => setMarginDeltaSim(Number(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer h-2 bg-zinc-800 rounded-lg"
            />
          </div>

          <div className="p-5 rounded-2xl bg-gradient-to-tr from-amber-950/40 via-black to-zinc-950 border border-amber-500/40 text-center space-y-1.5 shadow-[0_0_25px_rgba(212,175,55,0.2)]">
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
              Simulated 12-Month Target Forecast
            </span>
            <div className="text-3xl font-extrabold font-mono text-slate-100 flex items-center justify-center gap-2">
              <span className="text-gold-gradient">
                {currencySymbol}<AnimatedCounter value={simulatedTargetPrice} decimals={2} />
              </span>
              <ArrowUpRight className="w-6 h-6 text-emerald-400" />
            </div>
            <p className="text-[11px] text-zinc-400 font-sans">
              Based on {revenueGrowthSim}% top-line expansion and {marginDeltaSim}% margin shift from current verified baseline ({tickerData.price}).
            </p>
          </div>

        </SpotlightCard>

      </div>

    </div>
  );
};
