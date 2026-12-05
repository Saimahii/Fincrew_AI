import React, { useState } from 'react';
import { Mic, Volume2, Sparkles, Cpu, GitFork, ArrowRight, Play, CheckCircle2 } from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';

export const Phase4VoiceStudio = () => {
  const { 
    isSpeaking, 
    finleyText, 
    speakFinley, 
    triggerBargeIn, 
    isListening, 
    audioLevel, 
    voiceMuted, 
    setVoiceMuted 
  } = useFinCrew();

  const [customQuestion, setCustomQuestion] = useState('');
  const [speechRate, setSpeechRate] = useState(1.0);
  const [speechPitch, setSpeechPitch] = useState(1.0);

  const intentExamples = [
    { query: "Why is the confidence score at 94%?", target: "Fact-Checker Agent", color: "text-amber-400 border-amber-500/40 bg-amber-500/10" },
    { query: "What is the current RSI and 50-DMA level?", target: "Data Analyst Agent", color: "text-blue-400 border-blue-500/40 bg-blue-500/10" },
    { query: "Summarize the Bear case risks on valuation", target: "Bear Investment Agent", color: "text-rose-400 border-rose-500/40 bg-rose-500/10" },
    { query: "Did the Watcher detect any options volume spike?", target: "Watcher Agent", color: "text-purple-400 border-purple-500/40 bg-purple-500/10" },
  ];

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (!customQuestion.trim()) return;
    triggerBargeIn(customQuestion);
    setCustomQuestion('');
  };

  return (
    <div className="w-full h-full p-6 overflow-y-auto space-y-6 select-text">
      
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 glass-panel p-5 rounded-2xl border border-amber-500/30">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40">
            <Mic className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-base font-extrabold font-mono text-slate-100">
              Phase 4 — Interactive Voice Companion & Barge-in Studio
            </h2>
            <p className="text-xs text-slate-400 font-sans mt-0.5">
              Hands-free voice interaction: Interrupt Finley during briefings, transcribe via Whisper, and route intents to specific agents.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setVoiceMuted(!voiceMuted)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-mono transition-all ${
              voiceMuted
                ? 'bg-slate-900 text-slate-500 border-slate-800'
                : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-[0_0_12px_rgba(0,242,254,0.25)]'
            }`}
          >
            {voiceMuted ? 'TTS Voice Muted' : 'TTS Voice Active'}
          </button>
        </div>
      </div>

      {/* Voice Visualizer & Barge-in Test Playground */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Finley Live Voice Companion Terminal */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold font-mono text-cyan-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Finley Audio Companion Output
            </h3>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
              isSpeaking ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 animate-pulse' : 'bg-slate-800 text-slate-400'
            }`}>
              {isSpeaking ? 'SPEAKING' : 'IDLE'}
            </span>
          </div>

          {/* Animated Wave Spectrum */}
          <div className="h-16 bg-slate-950/80 rounded-xl border border-slate-800 flex items-center justify-center gap-1.5 px-4">
            {[0.2, 0.5, 0.8, 1.0, 0.6, 0.9, 0.4, 0.7, 0.9, 0.5, 0.3, 0.8, 0.6, 0.4].map((h, i) => (
              <div
                key={i}
                className="w-1.5 rounded-full bg-gradient-to-t from-cyan-500 via-sky-400 to-indigo-400 transition-all duration-75"
                style={{
                  height: `${Math.max(6, h * (audioLevel * 48))}px`,
                  opacity: isSpeaking ? 1 : 0.3,
                }}
              />
            ))}
          </div>

          {/* Current Transcript Box */}
          <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
            <span className="text-[10px] text-slate-500 font-mono block mb-1">Live Speech Synthesis Text:</span>
            <p className="text-xs text-slate-200 font-sans leading-relaxed">
              "{finleyText}"
            </p>
          </div>
        </div>

        {/* User Barge-in Voice Input Simulation */}
        <div className="glass-panel p-5 rounded-2xl border border-amber-500/30 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold font-mono text-amber-300 flex items-center gap-2">
              <Mic className="w-4 h-4 text-amber-400" />
              User Barge-in Microphone Input
            </h3>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
              isListening ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse' : 'bg-slate-800 text-slate-400'
            }`}>
              {isListening ? 'LISTENING (BARGE-IN)' : 'STANDBY'}
            </span>
          </div>

          <form onSubmit={handleCustomSubmit} className="space-y-3">
            <input
              type="text"
              placeholder="Type or speak a question to interrupt Finley (e.g. Why is margin risk high?)..."
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-950/80 border border-slate-700/80 focus:border-amber-400 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none font-sans"
            />

            <div className="flex items-center justify-between gap-3">
              <button
                type="submit"
                className="flex-1 py-2 px-4 bg-gradient-to-r from-amber-500/20 to-orange-500/20 hover:from-amber-500/30 hover:to-orange-500/30 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-mono font-bold transition-all shadow-[0_0_12px_rgba(245,158,11,0.2)]"
              >
                Send Barge-in Query
              </button>
            </div>
          </form>

          {/* Quick Voice Interruption Chips */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono text-slate-400 block">Or trigger pre-set barge-in queries:</span>
            <div className="grid grid-cols-1 gap-1.5">
              {intentExamples.map((ex, idx) => (
                <button
                  key={idx}
                  onClick={() => triggerBargeIn(ex.query)}
                  className="flex items-center justify-between p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:border-amber-500/30 text-left transition-all group"
                >
                  <span className="text-xs text-slate-300 font-sans group-hover:text-amber-300">
                    "{ex.query}"
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${ex.color}`}>
                    → {ex.target.split(' ')[0]}
                  </span>
                </button>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* Intent Routing Architecture Matrix (Page 7 Blueprint) */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-3">
        <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <GitFork className="w-4 h-4 text-cyan-400" />
          Autonomous Intent Router Dispatch Map
        </h3>
        <p className="text-xs text-slate-400 font-sans">
          When the user interrupts with a question, the lightweight LLM router dynamically delegates the query to the designated specialist agent:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <span className="text-[11px] font-bold text-amber-300 font-mono block mb-1">
              Confidence & Integrity Questions
            </span>
            <p className="text-xs text-slate-400 font-sans">
              Routed to <strong>Fact-Checker Agent</strong> to review grounding metrics and source links.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <span className="text-[11px] font-bold text-blue-300 font-mono block mb-1">
              Valuation & Ratio Questions
            </span>
            <p className="text-xs text-slate-400 font-sans">
              Routed to <strong>Data Analyst Agent</strong> to review P/E, RSI, balance sheet, and moving averages.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <span className="text-[11px] font-bold text-rose-300 font-mono block mb-1">
              Risks & Counter-Thesis Questions
            </span>
            <p className="text-xs text-slate-400 font-sans">
              Routed to <strong>Bear Agent</strong> to extract downside scenarios and margin headwinds.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
};
