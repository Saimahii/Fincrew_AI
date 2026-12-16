import React, { useState, useRef } from 'react';
import { 
  Terminal, 
  Cpu, 
  RefreshCw, 
  Maximize2,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';
import { SpotlightCard } from './SpotlightCard';

export const EventBusStream = () => {
  const { 
    eventLogs, 
    retryLoopActive, 
    setRetryLoopActive,
    backendLatencyMs,
    isLiveConnected
  } = useFinCrew();

  const [filterPhase, setFilterPhase] = useState(0);
  const logContainerRef = useRef(null);

  const filteredLogs = filterPhase === 0 
    ? eventLogs 
    : eventLogs.filter(log => log.phase === filterPhase);

  const getLogBadge = (type) => {
    switch (type) {
      case 'action':
        return <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">DISPATCH</span>;
      case 'agent':
        return <span className="px-1.5 py-0.5 rounded text-[9px] bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono">AGENT</span>;
      case 'verify':
        return <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono">FACT-CHECK</span>;
      case 'success':
        return <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono">VERIFIED</span>;
      case 'bull':
        return <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-mono">BULL</span>;
      case 'bear':
        return <span className="px-1.5 py-0.5 rounded text-[9px] bg-rose-500/20 text-rose-400 border border-rose-500/30 font-mono">BEAR</span>;
      case 'alert':
        return <span className="px-1.5 py-0.5 rounded text-[9px] bg-red-500/30 text-red-300 border border-red-500/50 animate-pulse font-mono">ALERT</span>;
      case 'voice':
        return <span className="px-1.5 py-0.5 rounded text-[9px] bg-purple-500/20 text-purple-300 border border-purple-500/30 font-mono">VOICE</span>;
      default:
        return <span className="px-1.5 py-0.5 rounded text-[9px] bg-zinc-800 text-zinc-400 font-mono">INFO</span>;
    }
  };

  const scrollFeedByPage = (direction) => {
    const el = logContainerRef.current;
    if (!el) return;
    sound.playBeep(direction > 0 ? 680 : 760);
    el.scrollBy({ top: direction * Math.max(220, el.clientHeight * 0.8), behavior: 'smooth' });
  };

  return (
    <SpotlightCard className="w-full h-[540px] p-5">
      <div className="h-full flex flex-col min-h-0 space-y-3">
      
      {/* Terminal Header */}
      <div className="flex items-center justify-between pb-3 border-b border-zinc-800 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Terminal className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold font-mono text-slate-100 uppercase tracking-wider">
              Event Bus Message Ledger
            </h3>
            <span className="text-[10px] text-zinc-400 font-mono flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              Shared Inter-Agent Message Pipeline
            </span>
          </div>
        </div>

        {/* Retry Loop Trigger */}
        <button
          onClick={() => {
            sound.playAlert();
            setRetryLoopActive(!retryLoopActive);
          }}
          className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-mono transition-all border ${
            retryLoopActive
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
              : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:text-amber-300 hover:border-amber-500/40'
          }`}
          title="Toggle Contradiction Retry Loop"
        >
          <RefreshCw className={`w-3 h-3 ${retryLoopActive ? 'animate-spin' : ''}`} />
          <span>{retryLoopActive ? 'Retry Loop Active' : 'Simulate Retry'}</span>
        </button>
      </div>

      {/* Phase Filters */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px] font-mono shrink-0">
        {[
          { id: 0, label: 'All Events' },
          { id: 1, label: 'P1: Verify' },
          { id: 2, label: 'P2: Debate' },
          { id: 3, label: 'P3: Watcher' },
          { id: 4, label: 'P4: Voice' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => {
              sound.playBeep(750);
              setFilterPhase(f.id);
            }}
            className={`px-2.5 py-1 rounded-lg transition-all whitespace-nowrap ${
              filterPhase === f.id
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Log Feed */}
      <div
        ref={logContainerRef}
        tabIndex={0}
        aria-label="Event Bus Message Feed"
        className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1.5 select-text font-mono text-xs focus:outline-none"
      >
        {filteredLogs.map((log) => (
          <div
            key={log.id}
            className="p-2.5 rounded-xl bg-black/60 border border-zinc-800/80 hover:border-amber-500/30 transition-all space-y-1"
          >
            <div className="flex items-center justify-between text-[10px]">
              <div className="flex items-center gap-1.5">
                {getLogBadge(log.type)}
                <span className="font-bold text-slate-200">{log.agent || log.sender || 'System'}</span>
                {typeof log.latencyMs === 'number' && (
                  <span className="text-[9px] text-emerald-400">({log.latencyMs}ms)</span>
                )}
              </div>
              <span className="text-zinc-500">{log.time || log.timestamp || ''}</span>
            </div>
            <p className="text-zinc-300 text-[11px] leading-relaxed break-words">
              {log.message}
            </p>
          </div>
        ))}
      </div>

      {/* Footer Info & Page Up / Page Down Controls */}
      <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-500 shrink-0">
        <span>Packets Logged: <strong className="text-amber-300">{eventLogs.length}</strong></span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => scrollFeedByPage(-1)}
            title="Page Up"
            className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-amber-300 transition-all"
          >
            <ChevronUp className="w-3 h-3" />
            <span>Up</span>
          </button>
          <button
            type="button"
            onClick={() => scrollFeedByPage(1)}
            title="Page Down"
            className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-amber-300 transition-all"
          >
            <ChevronDown className="w-3 h-3" />
            <span>Down</span>
          </button>
        </div>
        <span>
          RTT:{' '}
          <strong className={isLiveConnected ? 'text-emerald-400' : 'text-amber-300'}>
            {isLiveConnected && backendLatencyMs ? `${backendLatencyMs}ms` : 'Offline'}
          </strong>
        </span>
      </div>

      </div>
    </SpotlightCard>
  );
};
