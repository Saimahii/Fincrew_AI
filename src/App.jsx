import React, { useState, useEffect } from 'react';
import { FinCrewProvider, useFinCrew } from './context/FinCrewContext';
import { Scene3D } from './components/canvas/Scene3D';
import { Header } from './components/ui/Header';
import { EventBusStream } from './components/ui/EventBusStream';
import { FinancialMatrix } from './components/ui/FinancialMatrix';
import { FinleyVoiceHUD } from './components/ui/FinleyVoiceHUD';
import { AgentDetailModal } from './components/ui/AgentDetailModal';
import { VoiceCommandsModal } from './components/ui/VoiceCommandsModal';
import { FinleyChatDrawer } from './components/ui/FinleyChatDrawer';
import { GuidedTourOverlay } from './components/ui/GuidedTourOverlay';
import { Phase1VerificationView } from './components/views/Phase1VerificationView';
import { Phase2DebateView } from './components/views/Phase2DebateView';
import { Phase3WatcherStudio } from './components/views/Phase3WatcherStudio';
import { InteractiveDashboardView } from './components/views/InteractiveDashboardView';
import { ArchitectureGraphView } from './components/views/ArchitectureGraphView';
import { PaperTradingView } from './components/views/PaperTradingView';
import { SpotlightCard } from './components/ui/SpotlightCard';
import { 
  Sparkles, 
  Play, 
  ShieldCheck, 
  TrendingUp, 
  Activity, 
  Cpu, 
  Flame, 
  Radio, 
  BarChart3, 
  Layers, 
  ArrowRight,
  ArrowLeft,
  Search,
  Maximize2,
  Minimize2,
  X,
  Briefcase
} from 'lucide-react';
import { sound } from './utils/soundEffects';

const MainContent = () => {
  const { 
    activeTicker, 
    setActiveTicker,
    tickerData, 
    isLiveConnected,
    confidenceScore, 
    isRunningPipeline, 
    runFullPipeline,
    activeView,
    setActiveView,
    setCameraFocus,
    isZenMode,
    setIsZenMode
  } = useFinCrew();

  const [heroSearchInput, setHeroSearchInput] = useState('');

  // Listen for Escape key to exit Zen Mode
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isZenMode) {
        setIsZenMode(false);
        sound.playWhoosh();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isZenMode]);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    if (!heroSearchInput.trim()) return;
    const query = heroSearchInput.trim().toUpperCase();
    sound.playSuccess();
    setActiveTicker(query);
    setHeroSearchInput('');
  };

  const currencySymbol = tickerData.price.includes('₹') ? '₹' : '$';
  const quickPresets = ['NIFTY', 'NVDA', 'RELIANCE', 'TSLA', 'BTC', 'AAPL'];

  return (
    <div className="w-full min-h-screen bg-[#040407] luxury-grid text-slate-100 font-sans selection:bg-amber-500/30 selection:text-amber-200 overflow-x-hidden flex flex-col justify-between relative">
      
      {/* 1. Sleek Floating Header */}
      {!isZenMode && (
        <Header 
          isZenMode={isZenMode} 
          onToggleZen={() => setIsZenMode(!isZenMode)} 
        />
      )}

      {/* Floating Agent Detail Inspector Modal */}
      <AgentDetailModal />

      {/* Floating Voice Commands Guide Modal */}
      <VoiceCommandsModal />

      {/* Phase D: Scripted Guided Tour Overlay & First-Time Tour Prompt */}
      <GuidedTourOverlay />

      {/* === FULLSCREEN ZEN 3D OVERLAY MODE === */}
      {isZenMode && (
        <div className="fixed inset-0 z-50 w-screen h-screen bg-[#040407] flex flex-col justify-between p-6 pointer-events-none">
          {/* Fullscreen 3D WebGL Canvas */}
          <Scene3D isZenMode={true} />

          {/* Floating Top Controls */}
          <div className="relative z-10 flex items-center justify-between w-full pointer-events-auto">
            <div className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-black/80 backdrop-blur-2xl border border-amber-500/30 shadow-2xl">
              <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
              <div>
                <span className="text-xs font-bold font-mono text-gold-gradient block">FinCrew 3D Interactive Stage</span>
                <span className="text-[10px] text-zinc-400 font-mono">Drag to Rotate (360°) • Scroll to Zoom</span>
              </div>
            </div>

            <button
              onClick={() => {
                sound.playWhoosh();
                setIsZenMode(false);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-black/80 hover:bg-zinc-900 backdrop-blur-2xl border border-amber-500/40 text-amber-200 text-xs font-mono font-bold shadow-[0_0_25px_rgba(212,175,55,0.3)] hover:scale-105 transition-all"
            >
              <Minimize2 className="w-4 h-4 text-amber-400" />
              <span>Exit 3D Fullscreen (Esc)</span>
            </button>
          </div>

          {/* Floating Bottom Quick Ticker Readout */}
          <div className="relative z-10 max-w-xl mx-auto w-full pointer-events-auto">
            <div className="p-3.5 rounded-2xl bg-black/80 backdrop-blur-2xl border border-amber-500/30 flex items-center justify-between text-xs font-mono shadow-2xl">
              <div className="flex items-center gap-2">
                <span className="text-amber-300 font-bold">{tickerData.symbol}</span>
                <span className="text-slate-100">{tickerData.price}</span>
                <span className="text-emerald-400 font-bold">{tickerData.change}</span>
              </div>
              <div className="flex items-center gap-3 text-zinc-400">
                <span>RSI: <strong className="text-blue-300">{tickerData.rsi}</strong></span>
                <span>Score: <strong className="text-amber-300">{confidenceScore}%</strong></span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. DYNAMIC VIEW SWITCHING (When not in Zen Mode) */}
      {!isZenMode && (
        <>
          {/* === TAB 1: 3D HERO STAGE & FEATURE GATEWAY === */}
          {activeView === '3d' && (
            <main className="w-full flex-1 flex flex-col justify-between">
              
              {/* Hero 3D Stage Section */}
              <section className="relative w-full min-h-[85vh] flex flex-col justify-between p-4 sm:p-8 lg:p-12 overflow-hidden">
                
                {/* 3D Background Canvas with Falling Gold Artifacts */}
                <Scene3D isZenMode={false} />

                {/* Top Status Badges */}
                <div className="relative z-10 max-w-7xl mx-auto w-full flex items-center justify-between">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/75 backdrop-blur-xl border border-amber-500/30 shadow-md">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                    <span className="text-xs font-mono text-amber-200 font-semibold">
                      Autonomous Multi-Agent Financial Cockpit
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        sound.playWhoosh();
                        setIsZenMode(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/80 hover:bg-zinc-900 backdrop-blur-xl border border-amber-500/30 hover:border-amber-400 text-amber-200 text-xs font-mono font-bold shadow-sm transition-all"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>Full 3D Stage</span>
                    </button>

                    <div className="hidden sm:flex items-center gap-2 bg-black/75 backdrop-blur-xl px-3.5 py-1.5 rounded-full border border-zinc-800 font-mono text-xs text-zinc-400">
                      <span className={`w-2 h-2 rounded-full ${isLiveConnected ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
                      <span>
                        Exchange:{' '}
                        <strong className={isLiveConnected ? 'text-emerald-300' : 'text-amber-300'}>
                          {isLiveConnected ? 'LIVE FEED' : 'OFFLINE FALLBACK'}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Hero Central Headline & Search Console */}
                <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6 my-auto pt-6 pb-6">
                  
                  <div className="space-y-2">
                    <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-gold-gradient">
                      FinCrew AI
                    </h1>
                    <p className="text-sm sm:text-lg text-slate-200 font-light max-w-xl mx-auto leading-relaxed text-gold-subtle">
                      Zero-hallucination multi-agent intelligence debated across opposing investment cases.
                    </p>
                  </div>

                  {/* Centered Asset Search Console */}
                  <div className="w-full bg-black/80 backdrop-blur-2xl p-3 sm:p-4 rounded-3xl border border-amber-500/35 shadow-[0_0_35px_rgba(212,175,55,0.2)] space-y-3">
                    <form onSubmit={handleHeroSearch} className="flex items-center gap-2 w-full">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-3.5" />
                        <input
                          type="text"
                          placeholder="Search any asset (NIFTY, RELIANCE, TSLA, BTC)..."
                          value={heroSearchInput}
                          onChange={(e) => setHeroSearchInput(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 bg-zinc-950/90 border border-zinc-700/80 focus:border-amber-400 rounded-2xl text-xs sm:text-sm font-mono text-slate-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-amber-400 transition-all"
                        />
                      </div>

                      <button
                        type="submit"
                        className="px-4 sm:px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-slate-950 font-extrabold font-mono text-xs tracking-wider shadow-[0_0_20px_rgba(212,175,55,0.5)] transition-all flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <span>Search</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </form>

                    {/* Quick Presets */}
                    <div className="flex items-center justify-between gap-2 pt-1 px-1">
                      <span className="text-[11px] font-mono text-zinc-400 hidden sm:inline">Presets:</span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {quickPresets.map((sym) => (
                          <button
                            key={sym}
                            onClick={() => {
                              sound.playBeep(800);
                              setActiveTicker(sym);
                            }}
                            className={`px-3 py-1 rounded-xl text-xs font-bold font-mono transition-all ${
                              activeTicker === sym
                                ? 'bg-amber-400 text-slate-950 font-extrabold shadow-[0_0_12px_rgba(212,175,55,0.6)]'
                                : 'bg-zinc-900/80 text-zinc-400 hover:text-amber-200 border border-zinc-800'
                            }`}
                          >
                            {sym}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                </div>

                {/* Live Ticker Bar */}
                <div className="relative z-10 max-w-6xl mx-auto w-full">
                  <div className="glass-panel p-4 rounded-2xl border border-amber-500/30 grid grid-cols-2 sm:grid-cols-4 gap-4 shadow-xl">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 font-mono block">Asset Symbol</span>
                        <span className="text-sm font-bold font-mono text-amber-300">{tickerData.symbol} ({tickerData.name.split(' ')[0]})</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        <span className="text-xs font-bold font-mono">{currencySymbol}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 font-mono block">Live Price</span>
                        <span className="text-sm font-bold font-mono text-slate-100">{tickerData.price} <small className="text-emerald-400 font-semibold">{tickerData.change}</small></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        <Activity className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 font-mono block">14-Day RSI</span>
                        <span className="text-sm font-bold font-mono text-blue-300">{tickerData.rsi} / 100</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-zinc-400 font-mono block">Fact-Check Score</span>
                        <span className="text-sm font-bold font-mono text-amber-300">{confidenceScore}% Grounded</span>
                      </div>
                    </div>
                  </div>
                </div>

              </section>

              {/* 4 Interactive Gateway Cards */}
              <section className="max-w-7xl mx-auto px-4 sm:px-8 py-12 space-y-6 w-full">
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <div>
                    <h2 className="text-xl font-bold font-mono text-gold-gradient">
                      Autonomous Multi-Agent Systems
                    </h2>
                    <p className="text-xs text-zinc-400 font-sans">
                      Select any module below to launch its dedicated interactive workbench.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-amber-400/80 hidden sm:inline">Click to Open Deep-Dive View →</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  
                  {/* Card 1: Phase 1 Verification */}
                  <SpotlightCard 
                    onClick={() => {
                      sound.playSuccess();
                      setActiveView('phase1');
                    }}
                    className="p-5 cursor-pointer hover:border-amber-400/60 transition-all group space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30 group-hover:scale-110 transition-all">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-mono font-bold text-amber-400 group-hover:translate-x-1 transition-all flex items-center gap-1">
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold font-mono text-slate-100 group-hover:text-amber-300 transition-all">
                        P1: Verification
                      </h3>
                      <p className="text-xs text-zinc-400 font-sans mt-1">
                        Claim-by-claim veracity ledger with interactive contradiction retry loops.
                      </p>
                    </div>
                  </SpotlightCard>

                  {/* Card 2: Phase 2 Debate */}
                  <SpotlightCard 
                    onClick={() => {
                      sound.playSuccess();
                      setActiveView('phase2');
                    }}
                    className="p-5 cursor-pointer hover:border-emerald-400/60 transition-all group space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 group-hover:scale-110 transition-all">
                        <Flame className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-mono font-bold text-emerald-400 group-hover:translate-x-1 transition-all flex items-center gap-1">
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold font-mono text-slate-100 group-hover:text-emerald-300 transition-all">
                        P2: Debate Arena
                      </h3>
                      <p className="text-xs text-zinc-400 font-sans mt-1">
                        Bull vs. Bear argument clash with Finley AI live moderation & thesis bias.
                      </p>
                    </div>
                  </SpotlightCard>

                  {/* Card 3: Phase 3 Watcher */}
                  <SpotlightCard 
                    onClick={() => {
                      sound.playSuccess();
                      setActiveView('phase3');
                    }}
                    className="p-5 cursor-pointer hover:border-purple-400/60 transition-all group space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="p-2.5 rounded-xl bg-purple-500/15 text-purple-300 border border-purple-500/30 group-hover:scale-110 transition-all">
                        <Radio className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-mono font-bold text-purple-400 group-hover:translate-x-1 transition-all flex items-center gap-1">
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold font-mono text-slate-100 group-hover:text-purple-300 transition-all">
                        P3: 24/7 Watcher
                      </h3>
                      <p className="text-xs text-zinc-400 font-sans mt-1">
                        Sonar radar pulse scanning for price deltas with simulated shock alerts.
                      </p>
                    </div>
                  </SpotlightCard>

                  {/* Card 4: Analytics */}
                  <SpotlightCard 
                    onClick={() => {
                      sound.playSuccess();
                      setActiveView('charts');
                    }}
                    className="p-5 cursor-pointer hover:border-blue-400/60 transition-all group space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="p-2.5 rounded-xl bg-blue-500/15 text-blue-300 border border-blue-500/30 group-hover:scale-110 transition-all">
                        <BarChart3 className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-mono font-bold text-blue-400 group-hover:translate-x-1 transition-all flex items-center gap-1">
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold font-mono text-slate-100 group-hover:text-blue-300 transition-all">
                        Analytics & Forecast
                      </h3>
                      <p className="text-xs text-zinc-400 font-sans mt-1">
                        Interactive technical candles, RSI oscillator, and Monte-Carlo target simulator.
                      </p>
                    </div>
                  </SpotlightCard>

                  {/* Card 5: Paper Trading Terminal */}
                  <SpotlightCard 
                    onClick={() => {
                      sound.playSuccess();
                      setActiveView('trade');
                    }}
                    className="p-5 cursor-pointer hover:border-amber-400/60 transition-all group space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30 group-hover:scale-110 transition-all">
                        <Briefcase className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-mono font-bold text-amber-400 group-hover:translate-x-1 transition-all flex items-center gap-1">
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold font-mono text-slate-100 group-hover:text-amber-300 transition-all">
                        Paper Trading
                      </h3>
                      <p className="text-xs text-zinc-400 font-sans mt-1">
                        Zero-risk virtual wallet ($100K / ₹10L), live BUY/SELL execution &amp; real-time P&amp;L.
                      </p>
                    </div>
                  </SpotlightCard>

                </div>
              </section>

              {/* Live Cockpit Section */}
              <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-6 w-full border-t border-zinc-900">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                  <EventBusStream />
                  <FinancialMatrix />
                </div>
              </section>

            </main>
          )}

          {/* === TAB 2: PHASE 1 VERIFICATION WORKBENCH === */}
          {activeView === 'phase1' && (
            <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 w-full flex-1">
              <button
                onClick={() => {
                  sound.playWhoosh();
                  setActiveView('3d');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/60 hover:bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-zinc-300 hover:text-amber-200 transition-all"
              >
                <ArrowLeft className="w-4 h-4 text-amber-400" />
                <span>← Back to 3D Stage</span>
              </button>
              <Phase1VerificationView />
            </main>
          )}

          {/* === TAB 3: PHASE 2 BULL VS BEAR DEBATE ARENA === */}
          {activeView === 'phase2' && (
            <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 w-full flex-1">
              <button
                onClick={() => {
                  sound.playWhoosh();
                  setActiveView('3d');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/60 hover:bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-zinc-300 hover:text-amber-200 transition-all"
              >
                <ArrowLeft className="w-4 h-4 text-amber-400" />
                <span>← Back to 3D Stage</span>
              </button>
              <Phase2DebateView />
            </main>
          )}

          {/* === TAB 4: PHASE 3 WATCHER STUDIO === */}
          {activeView === 'phase3' && (
            <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 w-full flex-1">
              <button
                onClick={() => {
                  sound.playWhoosh();
                  setActiveView('3d');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/60 hover:bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-zinc-300 hover:text-amber-200 transition-all"
              >
                <ArrowLeft className="w-4 h-4 text-amber-400" />
                <span>← Back to 3D Stage</span>
              </button>
              <Phase3WatcherStudio />
            </main>
          )}

          {/* === TAB 5: ANALYTICS & MONTE-CARLO SIMULATOR === */}
          {activeView === 'charts' && (
            <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 w-full flex-1">
              <button
                onClick={() => {
                  sound.playWhoosh();
                  setActiveView('3d');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/60 hover:bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-zinc-300 hover:text-amber-200 transition-all"
              >
                <ArrowLeft className="w-4 h-4 text-amber-400" />
                <span>← Back to 3D Stage</span>
              </button>
              <InteractiveDashboardView />
            </main>
          )}

          {/* === TAB 5.5: SIMULATED PAPER TRADING TERMINAL === */}
          {activeView === 'trade' && (
            <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 w-full flex-1">
              <button
                onClick={() => {
                  sound.playWhoosh();
                  setActiveView('3d');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/60 hover:bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-zinc-300 hover:text-amber-200 transition-all"
              >
                <ArrowLeft className="w-4 h-4 text-amber-400" />
                <span>← Back to 3D Stage</span>
              </button>
              <PaperTradingView />
            </main>
          )}

          {/* === TAB 6: SYSTEM ARCHITECTURE BLUEPRINT === */}
          {activeView === 'architecture' && (
            <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6 w-full flex-1">
              <button
                onClick={() => {
                  sound.playWhoosh();
                  setActiveView('3d');
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/60 hover:bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-zinc-300 hover:text-amber-200 transition-all"
              >
                <ArrowLeft className="w-4 h-4 text-amber-400" />
                <span>← Back to 3D Stage</span>
              </button>
              <ArchitectureGraphView />
            </main>
          )}

          {/* 3. Footer */}
          <footer className="w-full py-6 border-t border-zinc-900 text-center text-xs font-mono text-zinc-500 space-y-1">
            <p>© 2026 FinCrew AI — Autonomous Multi-Agent Financial Cockpit.</p>
            <p className="text-zinc-600 text-[10px]">Built with React 19, Three.js, Tailwind CSS, FastAPI, SQLAlchemy, and yfinance (100% Free Open-Source).</p>
          </footer>

          {/* 4. Sticky Bottom Voice HUD */}
          <div className="sticky bottom-0 z-40 w-full">
            <FinleyVoiceHUD />
          </div>

          {/* 5. Floating Conversational Chat with Finley Drawer */}
          <FinleyChatDrawer />
        </>
      )}

    </div>
  );
};

export const App = () => {
  return (
    <FinCrewProvider>
      <MainContent />
    </FinCrewProvider>
  );
};

export default App;
