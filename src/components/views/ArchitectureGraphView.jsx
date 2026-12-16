import React from 'react';
import { Layers, ShieldCheck, Flame, Radio, Mic, CheckCircle2 } from 'lucide-react';
import { SpotlightCard } from '../ui/SpotlightCard';

export const ArchitectureGraphView = () => {
  const openSourceStack = [
    { component: 'Multi-Agent Orchestrator', tool: 'Custom Python Agents + FastAPI (asyncio.gather)', cost: 'Free, Open-Source' },
    { component: 'LLM Reasoning Engine', tool: 'Google Gemini API + Grounded Rule-Based Fallback', cost: 'Free Tier / $0 Fallback' },
    { component: 'Database & Persistence', tool: 'SQLAlchemy ORM (SQLite Local / Neon PostgreSQL)', cost: 'Free Tier' },
    { component: 'Market & Price Data', tool: 'yfinance (Yahoo Finance 6M OHLCV & Fundamentals)', cost: 'Free Open-Source' },
    { component: 'News & Sentiment', tool: 'Google News RSS + feedparser + VADER + Financial Lexicon', cost: 'Free Open-Source' },
    { component: 'Quant & Monte Carlo', tool: 'Pandas (RSI-14, 50-DMA) + NumPy Monte Carlo GBM', cost: 'Free Open-Source' },
    { component: 'Report Generation', tool: 'fpdf2 (Server PDF) + Markdown & Print HTML', cost: 'Free Open-Source' },
    { component: 'Voice Engine (STT & TTS)', tool: 'Browser Web Speech API + Multi-Persona Chunked TTS', cost: 'Free Browser Native' },
    { component: 'Event Bus & Streaming', tool: 'Python asyncio.Queue + Server-Sent Events (SSE)', cost: 'Free Built-in' },
    { component: '3D Stage & Frontend', tool: 'React 19 + Vite + Three.js + Tailwind CSS', cost: 'Free Open-Source' },
  ];

  return (
    <div className="w-full space-y-6 select-text">
      
      {/* Top Header */}
      <SpotlightCard className="p-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold font-mono text-slate-100">
              FinCrew AI — Complete System Architecture Blueprint
            </h2>
            <p className="text-xs text-zinc-400 font-sans mt-0.5">
              End-to-End Autonomous Financial Analysis and Sentiment Reporting Pipeline with 100% Free & Open-Source Tools.
            </p>
          </div>
        </div>
      </SpotlightCard>

      {/* 4-Phase Sequential Flow Diagram */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Phase 1 Card */}
        <SpotlightCard className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-bold">
              PHASE 1
            </span>
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
          </div>
          <h3 className="text-xs font-bold font-mono text-slate-200">Verified Core Analysis</h3>
          <p className="text-[11px] text-zinc-400 font-sans leading-relaxed">
            Market Researcher + Data Analyst run in parallel. Fact-Checker verifies claims with confidence scoring and retry loops.
          </p>
          <div className="pt-2 text-[10px] font-mono text-cyan-300">
            Output: Verified Draft Report
          </div>
        </SpotlightCard>

        {/* Phase 2 Card */}
        <SpotlightCard className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
              PHASE 2
            </span>
            <Flame className="w-4 h-4 text-emerald-400" />
          </div>
          <h3 className="text-xs font-bold font-mono text-slate-200">Bull vs. Bear Debate</h3>
          <p className="text-[11px] text-zinc-400 font-sans leading-relaxed">
            Opposing agents challenge growth vs risk moats. Report Writer synthesizes a balanced thesis under Finley's moderation.
          </p>
          <div className="pt-2 text-[10px] font-mono text-emerald-300">
            Output: Balanced Thesis & PDF Report
          </div>
        </SpotlightCard>

        {/* Phase 3 Card */}
        <SpotlightCard className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30 font-bold">
              PHASE 3
            </span>
            <Radio className="w-4 h-4 text-purple-400" />
          </div>
          <h3 className="text-xs font-bold font-mono text-slate-200">Continuous Monitoring</h3>
          <p className="text-[11px] text-zinc-400 font-sans leading-relaxed">
            Watcher Agent polls lightweight delta metrics via Cron. Dispatches voice alerts only when materiality thresholds are breached.
          </p>
          <div className="pt-2 text-[10px] font-mono text-purple-300">
            Output: Proactive Market Shock Voice Alerts
          </div>
        </SpotlightCard>

        {/* Phase 4 Card */}
        <SpotlightCard className="p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold">
              PHASE 4
            </span>
            <Mic className="w-4 h-4 text-amber-400" />
          </div>
          <h3 className="text-xs font-bold font-mono text-slate-200">Interactive Voice Q&A</h3>
          <p className="text-[11px] text-zinc-400 font-sans leading-relaxed">
            Conversational companion voice interaction with mic barge-in and intent routing to appropriate agents for grounded answers.
          </p>
          <div className="pt-2 text-[10px] font-mono text-amber-300">
            Output: Natural Voice Dialogue & Barge-in
          </div>
        </SpotlightCard>

      </div>

      {/* 100% Free Open-Source Tool Stack Matrix */}
      <SpotlightCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            100% Free & Open-Source Technology Stack Mapping
          </h3>
          <span className="text-[11px] font-mono text-emerald-400 font-bold">$0.00 Total Infrastructure Cost</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono min-w-[500px]">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 text-[11px]">
                <th className="pb-3 font-semibold">Architecture Component</th>
                <th className="pb-3 font-semibold">Selected Open-Source Tool</th>
                <th className="pb-3 font-semibold">Licensing / Pricing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-sans">
              {openSourceStack.map((item, idx) => (
                <tr key={idx} className="hover:bg-zinc-900/40 transition-colors">
                  <td className="py-3 pr-4 font-mono font-medium text-slate-200">{item.component}</td>
                  <td className="py-3 pr-4 font-mono text-amber-300">{item.tool}</td>
                  <td className="py-3 pr-4 font-mono text-emerald-400 font-semibold">{item.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SpotlightCard>

    </div>
  );
};
