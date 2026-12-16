import React, { useState, useEffect } from 'react';
import { 
  X, 
  Mic, 
  Sparkles, 
  Compass, 
  Maximize2, 
  Camera, 
  TrendingUp, 
  Zap, 
  BookOpen, 
  Play,
  Volume2
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';

export const VoiceCommandsModal = () => {
  const { 
    isVoiceGuideOpen, 
    setIsVoiceGuideOpen, 
    handleSpokenQuery, 
    activeTicker 
  } = useFinCrew();

  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    if (!isVoiceGuideOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsVoiceGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVoiceGuideOpen, setIsVoiceGuideOpen]);

  if (!isVoiceGuideOpen) return null;

  const commandCategories = [
    {
      id: 'nav',
      title: 'Navigation & Views',
      icon: Compass,
      color: 'text-amber-400',
      badge: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
      commands: [
        { phrase: 'Go to 3D Stage', desc: 'Returns to the main 3D interactive hero stage' },
        { phrase: 'Open Phase 1', desc: 'Opens the Fact-Checking veracity ledger' },
        { phrase: 'Open Phase 2', desc: 'Opens the Bull vs. Bear debate arena' },
        { phrase: 'Open Phase 3', desc: 'Opens the 24/7 Watcher radar studio' },
        { phrase: 'Open Charts', desc: 'Opens technical candles & Monte Carlo simulation' },
        { phrase: 'Open Paper Trading', desc: 'Opens virtual portfolio & BUY/SELL execution terminal' },
        { phrase: 'Show Architecture', desc: 'Opens the full multi-agent blueprint' }
      ]
    },
    {
      id: 'zen',
      title: 'Fullscreen & Camera',
      icon: Maximize2,
      color: 'text-emerald-400',
      badge: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
      commands: [
        { phrase: 'Go Fullscreen', desc: 'Expands into full 3D interactive stage' },
        { phrase: 'Exit Fullscreen', desc: 'Returns to standard cockpit layout' },
        { phrase: 'Focus on Researcher', desc: 'Zooms camera onto Market Researcher' },
        { phrase: 'Focus on Analyst', desc: 'Zooms camera onto Quantitative Analyst' },
        { phrase: 'Focus on Debate', desc: 'Focuses camera on the Bull vs. Bear ring' },
        { phrase: 'Focus on Watcher', desc: 'Focuses camera on the 24/7 Watcher' },
        { phrase: 'Focus on Core', desc: 'Centers camera back on Finley Core' }
      ]
    },
    {
      id: 'assets',
      title: 'Asset Switching',
      icon: TrendingUp,
      color: 'text-cyan-400',
      badge: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300',
      commands: [
        { phrase: 'Switch to Tesla', desc: 'Loads live TSLA stock data & analysis' },
        { phrase: 'Switch to Reliance', desc: 'Loads live Reliance Industries (NSE) data' },
        { phrase: 'Switch to Nifty', desc: 'Loads live NIFTY 50 benchmark index' },
        { phrase: 'Switch to Apple', desc: 'Loads live Apple Inc. market metrics' },
        { phrase: 'Switch to Nvidia', desc: 'Loads live NVIDIA Corporation data' },
        { phrase: 'Switch to Bitcoin', desc: 'Loads live BTC crypto asset data' }
      ]
    },
    {
      id: 'exec',
      title: 'Pipeline & Actions',
      icon: Zap,
      color: 'text-purple-400',
      badge: 'bg-purple-500/10 border-purple-500/30 text-purple-300',
      commands: [
        { phrase: 'Run pipeline', desc: 'Executes all 4 autonomous phases sequentially' },
        { phrase: 'Start live debate', desc: 'Launches continuous 2–5 min Bull vs Bear audio debate + user input gate' },
        { phrase: 'Switch to Tesla and run pipeline', desc: 'Compound: switches asset & starts pipeline' },
        { phrase: 'Buy 5 shares', desc: 'Executes a simulated BUY order at live price' },
        { phrase: 'Sell 2 shares', desc: 'Executes a simulated SELL order & computes P&L' },
        { phrase: 'Export report', desc: 'Downloads verified Markdown executive memo' },
        { phrase: 'Check connection', desc: 'Pings FastAPI backend health & reports latency' },
        { phrase: 'Simulate price shock', desc: 'Triggers 24/7 Watcher radar alert' },
        { phrase: 'Trigger retry loop', desc: 'Tests Phase 1 contradiction detection' },
        { phrase: 'Mute voice', desc: 'Silences speech synthesis output' },
        { phrase: 'Unmute voice', desc: 'Re-enables speech synthesis audio' }
      ]
    },
    {
      id: 'terms',
      title: 'Stock Market & Metrics',
      icon: BookOpen,
      color: 'text-yellow-400',
      badge: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-300',
      commands: [
        { phrase: 'What is RSI?', desc: 'Explains 14-day momentum & speaks current value' },
        { phrase: 'What is PE ratio?', desc: 'Explains valuation multiples & current P/E' },
        { phrase: 'What is 50-DMA?', desc: 'Explains 50-day moving average trend' },
        { phrase: 'Explain Bull thesis', desc: 'Presents verified upside catalysts' },
        { phrase: 'Explain Bear risks', desc: 'Presents verified downside risks' },
        { phrase: 'What is the live price?', desc: 'Speaks current market price & 24h change' },
        { phrase: 'What is the latest news?', desc: 'Reads live Google News RSS headlines' },
        { phrase: 'How does the stock market work?', desc: 'Explains investing basics & decision-making' }
      ]
    }
  ];

  const handleTestCommand = (cmd) => {
    sound.playWakeChime();
    setIsVoiceGuideOpen(false);
    handleSpokenQuery(cmd);
  };

  const filteredCategories = activeTab === 'all' 
    ? commandCategories 
    : commandCategories.filter(c => c.id === activeTab);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-4xl max-h-[85vh] bg-[#0A0A10] border border-amber-500/40 rounded-3xl shadow-[0_0_50px_rgba(212,175,55,0.25)] flex flex-col overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300">
              <Mic className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold font-mono text-gold-gradient">
                Voice Command Guide & Actions
              </h2>
              <p className="text-xs text-zinc-400 font-sans">
                Say <strong className="text-amber-300">"Hey Finley"</strong> or click any <strong className="text-amber-300">▶ Try</strong> button below.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              sound.playWhoosh();
              setIsVoiceGuideOpen(false);
            }}
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-all border border-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-6 py-2.5 bg-black/60 border-b border-zinc-800/80 flex items-center gap-1.5 overflow-x-auto text-xs font-mono">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1 rounded-xl transition-all ${
              activeTab === 'all'
                ? 'bg-amber-400 text-slate-950 font-extrabold shadow-[0_0_12px_rgba(212,175,55,0.4)]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            All Commands
          </button>
          {commandCategories.map(cat => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveTab(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xl transition-all whitespace-nowrap ${
                  activeTab === cat.id
                    ? 'bg-amber-400 text-slate-950 font-extrabold shadow-[0_0_12px_rgba(212,175,55,0.4)]'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.title}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Command Grid */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {filteredCategories.map(cat => {
            const Icon = cat.icon;
            return (
              <div key={cat.id} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 ${cat.color}`} />
                  <h3 className="text-sm font-bold font-mono text-zinc-200">
                    {cat.title}
                  </h3>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${cat.badge}`}>
                    {cat.commands.length} Commands
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {cat.commands.map((cmd, idx) => (
                    <div 
                      key={idx}
                      className="p-3 rounded-2xl bg-zinc-950/70 border border-zinc-800/90 hover:border-amber-500/40 transition-all flex items-center justify-between gap-3 group"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs font-bold font-mono text-amber-300 group-hover:text-amber-200 transition-colors flex items-center gap-1">
                          <span>"{cmd.phrase}"</span>
                        </div>
                        <p className="text-[11px] text-zinc-400 font-sans truncate">
                          {cmd.desc}
                        </p>
                      </div>

                      <button
                        onClick={() => handleTestCommand(cmd.phrase)}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-400 text-amber-300 hover:text-slate-950 border border-amber-500/30 hover:border-amber-300 font-mono text-xs font-bold transition-all flex items-center gap-1 whitespace-nowrap shadow-sm active:scale-95"
                        title={`Test command: "${cmd.phrase}"`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Try</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer info */}
        <div className="px-6 py-3 border-t border-zinc-800/80 bg-zinc-950/90 flex items-center justify-between text-xs font-mono text-zinc-400">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Active Asset: <strong className="text-amber-300">{activeTicker}</strong></span>
          </div>
          <span className="text-[11px] text-zinc-500">Press Esc to close</span>
        </div>

      </div>
    </div>
  );
};
