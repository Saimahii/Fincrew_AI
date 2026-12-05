import React, { useState } from 'react';
import { Bot, X, Sparkles, Terminal, Wrench, Shield, CheckCircle } from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';

const AGENT_SPECS = {
  researcher: {
    title: 'Market Researcher Agent',
    role: 'Pulls latest financial news, filings, RSS feeds, and qualitative sentiment.',
    tools: ['Google News RSS', 'yfinance news feed', 'feedparser', 'VADER Sentiment'],
    framework: 'CrewAI / AutoGen Multi-Agent',
    llm: 'Google Gemini API (Free Tier) / Ollama Llama-3 (Local)',
    phase: 'Phase 1: Verified Core Analysis',
    status: 'Operational'
  },
  analyst: {
    title: 'Data Analyst Agent',
    role: 'Calculates quantitative valuation multiples, technical indicators (RSI, SMA, EMA), and balance sheet health.',
    tools: ['yfinance Python SDK', 'Pandas', 'NumPy', 'Matplotlib'],
    framework: 'CrewAI / AutoGen Multi-Agent',
    llm: 'Google Gemini API (Free Tier) / Ollama Llama-3 (Local)',
    phase: 'Phase 1: Verified Core Analysis',
    status: 'Operational'
  },
  factchecker: {
    title: 'Fact-Checker Agent',
    role: 'Cross-verifies claims between Researcher & Analyst outputs. Assigns confidence score (0-100%) and triggers retry loop on low confidence.',
    tools: ['Cross-Validation Logic', 'Zero-Hallucination Heuristics', 'Claim Reconciler'],
    framework: 'CrewAI Event Bus Engine',
    llm: 'Google Gemini API (Free Tier) / Ollama Llama-3 (Local)',
    phase: 'Phase 1: Verification Engine',
    status: 'Operational'
  },
  bull: {
    title: 'Bull Investment Agent',
    role: 'Constructs the strongest data-grounded bull thesis using verified facts only.',
    tools: ['Growth Vector Analyzer', 'Catalyst Extrapolator', 'Moat Assessor'],
    framework: 'CrewAI Debate Sub-Crew',
    llm: 'Google Gemini API (Free Tier) / Ollama Llama-3 (Local)',
    phase: 'Phase 2: Bull vs. Bear Debate',
    status: 'Active Debate'
  },
  bear: {
    title: 'Bear Investment Agent',
    role: 'Constructs aggressive counter-arguments and identifies macroeconomic & valuation downside risks.',
    tools: ['Risk Assessment Engine', 'Downside Stress-Testing', 'Margin Headwind Scanner'],
    framework: 'CrewAI Debate Sub-Crew',
    llm: 'Google Gemini API (Free Tier) / Ollama Llama-3 (Local)',
    phase: 'Phase 2: Bull vs. Bear Debate',
    status: 'Active Debate'
  },
  watcher: {
    title: 'Continuous Watcher Agent',
    role: 'Runs in background cron cycles to check for material price, news, and sentiment shifts without full pipeline cost.',
    tools: ['Async Cron Scheduler', 'Lightweight Delta Scanner', 'Materiality Threshold Validator'],
    framework: 'Python asyncio / Redis Queue',
    llm: 'Google Gemini API (Free Tier) / Ollama Llama-3 (Local)',
    phase: 'Phase 3: Continuous 24/7 Monitoring',
    status: 'Autonomous'
  },
  writer: {
    title: 'Report Writer Agent',
    role: 'Synthesizes verified facts, KPIs, and balanced Bull/Bear debate into a final structured PDF report.',
    tools: ['fpdf2 Python Library', 'ReportLab PDF Generator', 'Markdown Compiler'],
    framework: 'CrewAI Output Layer',
    llm: 'Google Gemini API (Free Tier) / Ollama Llama-3 (Local)',
    phase: 'Phase 1-2 Synthesis Output',
    status: 'Ready'
  },
  finley: {
    title: 'Finley Orchestration Companion',
    role: 'Subscribes to shared event bus, moderates multi-agent debates, synthesizes briefings, and conducts voice barge-in Q&A.',
    tools: ['Web Speech API / Edge-TTS', 'OpenAI Whisper (Offline/Local)', 'Python asyncio.Queue Bus'],
    framework: 'FinCrew AI Master Orchestrator',
    llm: 'Google Gemini API (Free Tier) / Ollama Llama-3 (Local)',
    phase: 'Central System Architecture',
    status: 'Live & Listening'
  }
};

export const AgentDetailModal = () => {
  const { activeAgent, setActiveAgent, setCameraFocus } = useFinCrew();
  const [isOpen, setIsOpen] = useState(false);

  const spec = AGENT_SPECS[activeAgent] || AGENT_SPECS.finley;

  return (
    <div className="absolute top-20 right-6 z-30">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 text-xs font-mono transition-all shadow-[0_0_15px_rgba(0,0,0,0.5)]"
      >
        <Bot className="w-3.5 h-3.5 text-cyan-400" />
        <span>Agent Spec: <strong className="text-cyan-300">{spec.title.split(' ')[0]}</strong></span>
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 glass-panel-glow rounded-2xl p-4 border border-cyan-500/40 shadow-[0_0_30px_rgba(0,242,254,0.25)] select-text">
          
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-700/80">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-100 font-mono">{spec.title}</h3>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3 text-xs">
            
            {/* Phase Badge */}
            <div className="inline-block px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-mono">
              {spec.phase}
            </div>

            {/* Role */}
            <div>
              <span className="text-[10px] uppercase font-mono text-slate-400 block mb-1">Role & Objective:</span>
              <p className="text-slate-200 leading-relaxed bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
                {spec.role}
              </p>
            </div>

            {/* Free Tool Stack */}
            <div>
              <span className="text-[10px] uppercase font-mono text-slate-400 block mb-1 flex items-center gap-1">
                <Wrench className="w-3 h-3 text-cyan-400" /> Free Software Stack:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {spec.tools.map((tool, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded-md bg-slate-800/80 border border-slate-700 text-[10px] font-mono text-slate-300"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>

            {/* Framework & LLM */}
            <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-1 text-[11px] font-mono">
              <div className="text-slate-400">
                Orchestration: <span className="text-slate-200">{spec.framework}</span>
              </div>
              <div className="text-slate-400">
                LLM Engine: <span className="text-emerald-400">{spec.llm}</span>
              </div>
            </div>

          </div>

        </div>
      )}
    </div>
  );
};
