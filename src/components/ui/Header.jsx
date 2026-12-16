import React from 'react';
import { 
  Play, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  ShieldCheck, 
  Flame, 
  Radio, 
  BarChart3, 
  Layers,
  Maximize2,
  Minimize2,
  Briefcase,
  Wifi,
  WifiOff,
  RefreshCw,
  HelpCircle
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';

export const Header = ({ isZenMode = false, onToggleZen }) => {
  const { 
    activeTicker, 
    isRunningPipeline, 
    runFullPipeline,
    voiceMuted, 
    setVoiceMuted,
    activeView,
    setActiveView,
    setCameraFocus,
    isLiveConnected,
    backendLatencyMs,
    isCheckingBackend,
    checkBackendHealth,
    tourState,
    activeTourStep,
    startTour,
    exitTour
  } = useFinCrew();

  const highlightTarget = tourState?.active && !tourState?.paused ? activeTourStep?.highlightTarget : null;
  const tourHighlightRing = 'ring-2 ring-amber-300 ring-offset-2 ring-offset-[#06060A] shadow-[0_0_24px_rgba(251,191,36,0.85)]';

  const navTabs = [
    { id: '3d', label: '3D Stage', icon: Sparkles },
    { id: 'phase1', label: 'Verification', icon: ShieldCheck },
    { id: 'phase2', label: 'Debate Arena', icon: Flame },
    { id: 'phase3', label: '24/7 Watcher', icon: Radio },
    { id: 'charts', label: 'Analytics', icon: BarChart3 },
    { id: 'trade', label: 'Paper Trade', icon: Briefcase },
    { id: 'architecture', label: 'Blueprint', icon: Layers },
  ];

  return (
    <header className="sticky top-0 z-50 w-full px-4 sm:px-8 py-2.5 bg-[#06060A]/90 backdrop-blur-2xl border-b border-amber-500/20 shadow-2xl transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        
        {/* Minimal Brand Logo */}
        <div 
          onClick={() => {
            setActiveView('3d');
            setCameraFocus('core');
            sound.playWhoosh();
          }}
          className="flex items-center gap-3 group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 via-amber-600 to-yellow-200 p-[1.5px] shadow-[0_0_20px_rgba(212,175,55,0.4)] group-hover:shadow-[0_0_30px_rgba(212,175,55,0.7)] transition-all">
            <div className="w-full h-full bg-[#07070B] rounded-[10px] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-extrabold tracking-wider text-gold-gradient">
                FinCrew AI
              </h1>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            </div>
            <p className="text-[10px] text-zinc-400 font-mono hidden sm:block">
              Companion: <span className="text-amber-200 font-semibold">Finley</span>
            </p>
          </div>
        </div>

        {/* Clean Center Tab Switcher */}
        <nav className="flex items-center gap-1 bg-black/75 p-1 rounded-2xl border border-zinc-800/90 overflow-x-auto max-w-full">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeView === tab.id;
            const isHighlighted = highlightTarget === `nav-${tab.id}`;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveView(tab.id);
                  sound.playBeep(isActive ? 850 : 650);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-extrabold shadow-[0_0_15px_rgba(212,175,55,0.6)]'
                    : 'text-zinc-400 hover:text-amber-200 hover:bg-zinc-900/80'
                } ${isHighlighted ? tourHighlightRing : ''}`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Backend Health Status, Run CTA, Fullscreen Toggle & Audio */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              sound.playBeep(720);
              checkBackendHealth(false);
            }}
            disabled={isCheckingBackend}
            title={isLiveConnected ? "FastAPI Backend Connected on Port 8000. Click to recheck." : "Backend offline. Using local fallback mode. Click to retry."}
            className={`hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono font-bold transition-all ${
              isLiveConnected
                ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300'
            }`}
          >
            {isCheckingBackend ? (
              <RefreshCw className="w-3 h-3 animate-spin" />
            ) : isLiveConnected ? (
              <Wifi className="w-3 h-3 text-emerald-400" />
            ) : (
              <WifiOff className="w-3 h-3 text-amber-400" />
            )}
            <span>
              {isCheckingBackend
                ? 'Checking...'
                : isLiveConnected
                  ? `Live :8000${backendLatencyMs ? ` (${backendLatencyMs}ms)` : ''}`
                  : 'Offline Fallback'}
            </span>
          </button>

          {onToggleZen && (
            <button
              onClick={() => {
                sound.playWhoosh();
                onToggleZen();
              }}
              title={isZenMode ? "Exit Fullscreen 3D" : "Enter Fullscreen 3D Mode"}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-mono font-bold transition-all shadow-sm"
            >
              {isZenMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isZenMode ? 'Exit 3D' : 'Full 3D'}</span>
            </button>
          )}

          <button
            onClick={() => {
              sound.playSuccess();
              runFullPipeline(activeTicker);
            }}
            disabled={isRunningPipeline}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold font-mono tracking-wider transition-all duration-300 shadow-lg ${
              isRunningPipeline
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse cursor-not-allowed'
                : 'bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 text-slate-950 shadow-[0_0_20px_rgba(212,175,55,0.4)] hover:shadow-[0_0_30px_rgba(212,175,55,0.7)] hover:scale-105 active:scale-95'
            } ${highlightTarget === 'run-pipeline' ? tourHighlightRing : ''}`}
          >
            <Play className={`w-3.5 h-3.5 ${isRunningPipeline ? 'animate-spin' : 'fill-slate-950'}`} />
            <span className="hidden sm:inline">{isRunningPipeline ? 'Running...' : 'Run Pipeline'}</span>
          </button>

          <button
            onClick={() => {
              sound.playBeep(760);
              if (tourState?.active) {
                exitTour();
              } else {
                startTour('all');
              }
            }}
            title={tourState?.active ? "Exit Guided Tour" : "Help & Interactive Guided Tour"}
            className={`p-2 rounded-xl border transition-all ${
              tourState?.active
                ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20 shadow-sm'
            } ${highlightTarget === 'help-tour' ? tourHighlightRing : ''}`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              sound.muted = !voiceMuted;
              setVoiceMuted(!voiceMuted);
            }}
            title={voiceMuted ? "Unmute Audio" : "Mute Audio"}
            className={`p-2 rounded-xl border transition-all ${
              voiceMuted
                ? 'bg-black/60 text-zinc-600 border-zinc-800'
                : 'bg-amber-500/10 text-amber-300 border-amber-500/30 shadow-sm'
            }`}
          >
            {voiceMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>

      </div>
    </header>
  );
};
