import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Flame,
  Sparkles,
  ShieldAlert,
  TrendingUp,
  Download,
  FileText,
  Volume2,
  Scale,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Mic,
  Send,
  Hand,
  CheckCircle2,
  Clock,
  MessageSquare,
  ArrowRight
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';
import { SpotlightCard } from '../ui/SpotlightCard';
import { exportInvestmentMemoMarkdown, exportInvestmentMemoHTML } from '../../utils/exportReport';
import { DURATION_PRESETS } from '../../utils/debateFallback';
import { useLiveDebate } from '../../hooks/useLiveDebate';

const formatElapsed = (sec) => {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
};

export const Phase2DebateView = () => {
  const {
    activeTicker,
    tickerData,
    confidenceScore,
    bullScore,
    setBullScore,
    setBearScore,
    speakPersona,
    stopSpeech,
    setActiveAgent,
    setCameraFocus,
    addEvent,
    debateAutoStartSignal,
    downloadPdfMemo,
  } = useFinCrew();

  const [userBias, setUserBias] = useState(bullScore || 60);
  const [previewRound, setPreviewRound] = useState(1);
  const transcriptEndRef = useRef(null);

  const {
    durationMode,
    setDurationMode,
    rounds,
    flatTurns,
    debateStatus,
    currentTurnIdx,
    activeTurn,
    activeSpeaker,
    transcript,
    elapsedSeconds,
    progressPct,
    userInputText,
    setUserInputText,
    isRecordingUserPoint,
    finalSynthesis,
    startLiveDebate,
    pauseDebate,
    resumeDebate,
    skipToNextTurn,
    openUserFloorNow,
    stopAndResetDebate,
    startUserVoiceInput,
    submitUserInputAndFinalize,
  } = useLiveDebate({
    activeTicker,
    tickerData,
    confidenceScore,
    userBias,
    setUserBias,
    setBullScore,
    setBearScore,
    speakPersona,
    stopSpeech,
    setActiveAgent,
    setCameraFocus,
    addEvent,
    debateAutoStartSignal,
  });

  // Auto-scroll live transcript cleanly as each turn is spoken
  useEffect(() => {
    if (transcriptEndRef.current) {
      transcriptEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [transcript]);

  // Keep previewRound synced during live debate
  useEffect(() => {
    if (activeTurn?.round) {
      setPreviewRound(activeTurn.round);
    }
  }, [activeTurn]);

  // Keep previewRound valid if durationMode shrinks total rounds
  useEffect(() => {
    if (previewRound > rounds.length) {
      setPreviewRound(1);
    }
  }, [rounds.length, previewRound]);

  const displayedRoundObj = rounds.find((r) => r.displayRound === previewRound) || rounds[0];

  // Pull the latest Bull, Bear, and Finley text for the active/previewed round
  const stageCards = useMemo(() => {
    const turns = displayedRoundObj?.turns || [];
    const bullTurns = turns.filter((t) => t.speaker === 'bull');
    const bearTurns = turns.filter((t) => t.speaker === 'bear');
    const finleyTurns = turns.filter((t) => t.speaker === 'finley');

    const latestSpokenBull = activeTurn?.speaker === 'bull' ? activeTurn.text : null;
    const latestSpokenBear = activeTurn?.speaker === 'bear' ? activeTurn.text : null;
    const latestSpokenFinley = activeTurn?.speaker === 'finley' ? activeTurn.text : null;

    return {
      topic: activeTurn?.topic || displayedRoundObj?.topic || `Dialectical Debate (${tickerData.symbol})`,
      bullText: latestSpokenBull || (bullTurns[0]?.text) || tickerData.bullPoints?.[0] || '',
      bearText: latestSpokenBear || (bearTurns[0]?.text) || tickerData.bearPoints?.[0] || '',
      finleyText: latestSpokenFinley || (finleyTurns[finleyTurns.length - 1]?.text) || tickerData.thesis || '',
    };
  }, [displayedRoundObj, activeTurn, tickerData]);

  const biasVerdict = useMemo(() => {
    if (userBias >= 75) return { label: 'High-Conviction Bullish', color: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15' };
    if (userBias >= 55) return { label: 'Constructive Bullish Bias', color: 'text-teal-300 border-teal-500/40 bg-teal-500/15' };
    if (userBias >= 45) return { label: 'Balanced / Neutral Hold', color: 'text-amber-300 border-amber-500/40 bg-amber-500/15' };
    if (userBias >= 25) return { label: 'Cautious / Defensive Bear', color: 'text-orange-300 border-orange-500/40 bg-orange-500/15' };
    return { label: 'High-Conviction Bearish', color: 'text-rose-300 border-rose-500/40 bg-rose-500/15' };
  }, [userBias]);

  const quickUserPrompts = [
    'I want a safe 3-year long-term hold with low risk',
    'I am looking for a short-term swing trade with strict stop-loss',
    'I am worried about high valuation and interest rate headwinds',
    'I plan to invest in 3 staggered tranches on dips',
  ];

  const isRunning = debateStatus === 'debating';
  const isPaused = debateStatus === 'paused';
  const isWaitingForUser = debateStatus === 'awaiting_user_input';
  const isSynthesizing = debateStatus === 'synthesizing';
  const isCompleted = debateStatus === 'completed';

  return (
    <div className="w-full space-y-6 select-text">

      {/* === 1. TOP LIVE DEBATE COMMAND CONSOLE === */}
      <SpotlightCard className="p-6 space-y-4">
        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl border ${
              isRunning
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50 animate-pulse'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}>
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold font-mono text-slate-100">
                  Phase 2 — Live Bull vs. Bear Multi-Turn Debate Arena
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {tickerData.symbol} • {tickerData.price} ({tickerData.change})
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-zinc-900 text-zinc-300 border border-zinc-700 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-amber-400" />
                  <span>{formatElapsed(elapsedSeconds)}</span>
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-sans mt-0.5">
                Continuous 2–5 minute voice debate on <strong className="text-slate-200">{tickerData.name}</strong> — listen, think, interject your own points, and receive a personalized final verdict.
              </p>
            </div>
          </div>

          {/* Primary Playback Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {(debateStatus === 'idle' || isCompleted) && (
              <button
                onClick={startLiveDebate}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-slate-950 font-extrabold font-mono text-xs tracking-wider shadow-[0_0_25px_rgba(212,175,55,0.45)] transition-all"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{isCompleted ? 'Replay Live Debate' : 'Start Live Debate'}</span>
              </button>
            )}

            {isRunning && (
              <button
                onClick={pauseDebate}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold font-mono text-xs transition-all"
              >
                <Pause className="w-4 h-4" />
                <span>Pause</span>
              </button>
            )}

            {isPaused && (
              <button
                onClick={resumeDebate}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold font-mono text-xs transition-all"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>Resume Debate</span>
              </button>
            )}

            {(isRunning || isPaused) && (
              <>
                <button
                  onClick={skipToNextTurn}
                  className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-slate-200 font-mono text-xs font-bold transition-all"
                  title="Advance to next speaker turn"
                >
                  <SkipForward className="w-3.5 h-3.5 text-amber-400" />
                  <span>Next Turn</span>
                </button>

                <button
                  onClick={openUserFloorNow}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-mono text-xs font-bold transition-all"
                  title="Pause debate and add your own points right now"
                >
                  <Hand className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Give My Input</span>
                </button>
              </>
            )}

            {debateStatus !== 'idle' && (
              <button
                onClick={stopAndResetDebate}
                className="flex items-center gap-1 px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-slate-200 font-mono text-xs transition-all"
                title="Stop and reset debate"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            <button
              onClick={() => {
                sound.playSuccess();
                downloadPdfMemo(activeTicker);
              }}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 text-xs font-mono font-bold transition-all"
              title="Download Institutional PDF Executive Memo"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>.PDF</span>
            </button>

            <button
              onClick={() => {
                sound.playSuccess();
                exportInvestmentMemoHTML(tickerData, confidenceScore, userBias, 100 - userBias);
              }}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-slate-200 text-xs font-mono font-bold transition-all"
              title="Download print-ready HTML Executive Memo"
            >
              <FileText className="w-3.5 h-3.5 text-amber-400" />
              <span>HTML Memo</span>
            </button>

            <button
              onClick={() => {
                sound.playSuccess();
                exportInvestmentMemoMarkdown(tickerData, confidenceScore, userBias, 100 - userBias);
              }}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-slate-200 text-xs font-mono font-bold transition-all"
              title="Download Markdown Executive Memo"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>.MD</span>
            </button>
          </div>
        </div>

        {/* Duration Mode Selector + Round Stepper + Live Progress Bar */}
        <div className="pt-3 border-t border-zinc-800/90 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Duration Presets (2 to 5 mins) */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono text-zinc-400">Debate Depth:</span>
            {Object.values(DURATION_PRESETS).map((preset) => (
              <button
                key={preset.id}
                disabled={isRunning || isSynthesizing}
                onClick={() => {
                  sound.playBeep(720);
                  setDurationMode(preset.id);
                }}
                className={`px-3 py-1 rounded-lg text-[11px] font-mono transition-all border ${
                  durationMode === preset.id
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 font-bold'
                    : 'bg-black/60 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                } ${(isRunning || isSynthesizing) ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Round Pills */}
          <div className="flex items-center gap-1.5 bg-black/75 p-1 rounded-xl border border-zinc-800 font-mono text-[11px] flex-wrap">
            {rounds.map((r) => (
              <button
                key={r.displayRound}
                onClick={() => {
                  if (!isRunning) {
                    sound.playBeep(620 + r.displayRound * 70);
                    setPreviewRound(r.displayRound);
                  }
                }}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  previewRound === r.displayRound
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-extrabold'
                    : 'text-zinc-400 hover:text-amber-200'
                }`}
              >
                R{r.displayRound}
              </button>
            ))}
            <span className={`px-2.5 py-1 rounded-lg font-bold ${
              isWaitingForUser
                ? 'bg-cyan-500 text-slate-950 animate-pulse'
                : isCompleted
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-zinc-500'
            }`}>
              User Input → Verdict
            </span>
          </div>
        </div>

        {/* Live Progress Telemetry Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-zinc-400">
              {isRunning && activeTurn
                ? `LIVE: Round ${activeTurn.round} of ${rounds.length} • Turn ${currentTurnIdx + 1}/${flatTurns.length} • ${activeTurn.role}`
                : isPaused
                  ? `PAUSED at Turn ${currentTurnIdx + 1}/${flatTurns.length} — Take your time to think, resume, or click Give My Input`
                  : isWaitingForUser
                    ? 'YOUR TURN: Finley is waiting for your input before moving to Final Output!'
                    : isSynthesizing
                      ? 'SYNTHESIZING: Bull & Bear are responding to your input, followed by Finley’s Final Verdict...'
                      : isCompleted
                        ? 'DEBATE COMPLETED: Final personalized verdict synthesized below.'
                        : `Ready (${rounds.length} rounds • ${flatTurns.length} live exchanges + interactive user input gate)`}
            </span>
            <span className="text-amber-300 font-bold">{progressPct}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-zinc-900 overflow-hidden border border-zinc-800">
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </SpotlightCard>

      {/* === 2. INTERACTIVE USER INPUT GATE (ASK USER FOR INPUTS BEFORE FINAL OUTPUT) === */}
      {(isWaitingForUser || isPaused) && (
        <SpotlightCard className="p-6 border-cyan-400/60 bg-gradient-to-br from-cyan-950/30 via-black/80 to-amber-950/20 shadow-[0_0_35px_rgba(34,211,238,0.18)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-cyan-500/20">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold font-mono text-cyan-200">
                  Your Floor — Share Your Points Before Final Verdict ({tickerData.symbol})
                </h3>
                <p className="text-xs text-zinc-300 font-sans">
                  Finley is waiting for your input. Speak or type your time horizon, risk concerns, or questions—Bull &amp; Bear will address them directly before delivering the final output.
                </p>
              </div>
            </div>
          </div>

          {/* Quick Perspective Chips */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono text-zinc-400">Quick Points:</span>
            {quickUserPrompts.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  sound.playBeep(760);
                  setUserInputText(prompt);
                }}
                className="px-2.5 py-1 rounded-lg bg-zinc-900/90 hover:bg-cyan-500/15 border border-zinc-700 hover:border-cyan-400/50 text-[11px] font-sans text-zinc-300 hover:text-cyan-200 transition-all"
              >
                + {prompt}
              </button>
            ))}
          </div>

          {/* Voice + Text Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitUserInputAndFinalize();
            }}
            className="space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <textarea
                rows={2}
                value={userInputText}
                onChange={(e) => setUserInputText(e.target.value)}
                placeholder={`Share your thoughts on ${tickerData.symbol} (e.g., "I want to hold for 3 years, worried about valuation risk — should I buy in tranches?")...`}
                className="flex-1 px-4 py-2.5 rounded-xl bg-black/80 border border-cyan-500/40 focus:border-cyan-300 text-xs sm:text-sm font-sans text-slate-100 placeholder-zinc-500 focus:outline-none resize-none"
              />

              <button
                type="button"
                onClick={startUserVoiceInput}
                className={`px-4 py-2.5 rounded-xl font-mono text-xs font-bold flex items-center justify-center gap-2 border transition-all whitespace-nowrap ${
                  isRecordingUserPoint
                    ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                    : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/40 text-cyan-200'
                }`}
              >
                <Mic className="w-4 h-4" />
                <span>{isRecordingUserPoint ? 'Listening...' : 'Speak Point'}</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <button
                type="submit"
                className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 font-extrabold font-mono text-xs tracking-wide shadow-lg transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit My Points &amp; Generate Final Output</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => submitUserInputAndFinalize('')}
                className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 font-mono text-xs font-bold transition-all"
              >
                No Extra Input → Move Directly to Final Output
              </button>
            </div>
          </form>
        </SpotlightCard>
      )}

      {/* === 3. FINAL SYNTHESIZED OUTPUT CARD (AFTER USER INPUT) === */}
      {finalSynthesis && (
        <SpotlightCard className="p-6 border-emerald-400/50 bg-gradient-to-br from-emerald-950/25 via-black/90 to-amber-950/20 space-y-5 shadow-[0_0_35px_rgba(16,185,129,0.18)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-emerald-500/25">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                    Final Verified Investment Output • {finalSynthesis.model}
                  </span>
                  {finalSynthesis.usedFallback !== false ? (
                    <span
                      title={finalSynthesis.fallbackReason || 'Rule-based fallback active'}
                      className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    >
                      Rule-Based Fallback{finalSynthesis.fallbackReason ? ` (${finalSynthesis.fallbackReason})` : ''}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                      Live Gemini Synthesis
                    </span>
                  )}
                </div>
                <h3 className="text-base font-extrabold font-mono text-slate-100">
                  {finalSynthesis.verdictBadge} ({finalSynthesis.symbol})
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold">
              <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Bull {finalSynthesis.adjustedBullBias}%
              </span>
              <span className="px-3 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                Bear {finalSynthesis.adjustedBearBias}%
              </span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-black/70 border border-amber-500/30 space-y-1.5">
            <span className="text-[10px] font-mono uppercase text-amber-300 font-bold block">
              Finley Final Consensus (Incorporating: "{finalSynthesis.userInputEcho}")
            </span>
            <p className="text-sm text-slate-100 leading-relaxed font-sans">
              {finalSynthesis.finalVerdict}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-1.5">
              <span className="text-[11px] font-mono font-bold text-emerald-300 block">Bull Agent Response to You</span>
              <p className="text-xs text-zinc-200 leading-relaxed font-sans">{finalSynthesis.bullResponse}</p>
            </div>
            <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/30 space-y-1.5">
              <span className="text-[11px] font-mono font-bold text-rose-300 block">Bear Agent Risk Check to You</span>
              <p className="text-xs text-zinc-200 leading-relaxed font-sans">{finalSynthesis.bearResponse}</p>
            </div>
          </div>

          {Array.isArray(finalSynthesis.takeaways) && finalSynthesis.takeaways.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
              <span className="text-[11px] font-mono font-bold text-amber-300 block">Key Actionable Takeaways</span>
              <ul className="space-y-1 text-xs text-zinc-300 font-sans">
                {finalSynthesis.takeaways.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-emerald-400 font-bold">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SpotlightCard>
      )}

      {/* === 4. MAIN DUAL-AGENT DEBATE STAGE (BULL VS BEAR) === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Bull Agent Card */}
        <SpotlightCard
          className={`p-6 space-y-4 transition-all duration-300 ${
            activeSpeaker === 'bull'
              ? 'border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.28)] ring-1 ring-emerald-400/50'
              : 'border-emerald-500/30'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400">
                <TrendingUp className="w-4 h-4" />
              </span>
              <span className="font-bold font-mono text-emerald-400 text-sm">Bull Agent (Growth Case)</span>
            </div>
            {activeSpeaker === 'bull' ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500 text-slate-950 flex items-center gap-1 animate-pulse">
                <Volume2 className="w-3 h-3" />
                <span>SPEAKING LIVE</span>
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {tickerData.isLive ? 'Live Exchange Grounded' : 'Verified Grounding'}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <span className="text-xs font-mono text-zinc-400 block font-semibold">
              Topic: {stageCards.topic}
            </span>
            <p className="text-sm text-zinc-200 leading-relaxed font-sans bg-black/60 p-4 rounded-xl border border-zinc-800/80 min-h-[108px]">
              "{stageCards.bullText}"
            </p>
          </div>
        </SpotlightCard>

        {/* Bear Agent Card */}
        <SpotlightCard
          className={`p-6 space-y-4 transition-all duration-300 ${
            activeSpeaker === 'bear'
              ? 'border-rose-400 shadow-[0_0_30px_rgba(244,63,94,0.28)] ring-1 ring-rose-400/50'
              : 'border-rose-500/30'
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-rose-500/20 text-rose-400">
                <ShieldAlert className="w-4 h-4" />
              </span>
              <span className="font-bold font-mono text-rose-400 text-sm">Bear Agent (Risk Case)</span>
            </div>
            {activeSpeaker === 'bear' ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500 text-white flex items-center gap-1 animate-pulse">
                <Volume2 className="w-3 h-3" />
                <span>SPEAKING LIVE</span>
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30">
                Risk Audit Active
              </span>
            )}
          </div>

          <div className="space-y-2">
            <span className="text-xs font-mono text-zinc-400 block font-semibold">
              Topic: {stageCards.topic}
            </span>
            <p className="text-sm text-zinc-200 leading-relaxed font-sans bg-black/60 p-4 rounded-xl border border-zinc-800/80 min-h-[108px]">
              "{stageCards.bearText}"
            </p>
          </div>
        </SpotlightCard>

      </div>

      {/* === 5. FINLEY MODERATION & LIVE SCROLLING TRANSCRIPT === */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* Finley Live Moderation & Bias Weighting */}
        <SpotlightCard
          className={`lg:col-span-5 p-6 space-y-4 transition-all ${
            activeSpeaker === 'finley'
              ? 'border-amber-400 shadow-[0_0_28px_rgba(245,158,11,0.25)]'
              : 'border-amber-500/30'
          }`}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-mono font-bold">
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>Finley Live Moderation</span>
            </div>
            {activeSpeaker === 'finley' ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-400 text-slate-950 flex items-center gap-1 animate-pulse">
                <Volume2 className="w-3 h-3" />
                <span>SPEAKING</span>
              </span>
            ) : (
              <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${biasVerdict.color}`}>
                <Scale className="w-3 h-3" />
                <span>{biasVerdict.label}</span>
              </div>
            )}
          </div>

          <p className="text-sm text-zinc-200 font-sans bg-black/60 p-4 rounded-xl border border-amber-500/20 leading-relaxed">
            {stageCards.finleyText}
          </p>

          {/* User Thesis Weight Bias Slider */}
          <div className="space-y-2 pt-2 border-t border-zinc-800/80">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-rose-400 font-bold">Bear: {100 - userBias}%</span>
              <span className="text-amber-300">Your Thesis Bias</span>
              <span className="text-emerald-400 font-bold">Bull: {userBias}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={userBias}
              onChange={(e) => {
                const v = Number(e.target.value);
                setUserBias(v);
                setBullScore(v);
                setBearScore(100 - v);
              }}
              className="w-full accent-amber-400 cursor-pointer h-2 bg-zinc-800 rounded-lg"
            />
          </div>
        </SpotlightCard>

        {/* Live Debate Transcript Stream */}
        <SpotlightCard className="lg:col-span-7 p-6 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-200 uppercase tracking-wider">
              <MessageSquare className="w-4 h-4 text-amber-400" />
              <span>Live Debate Exchange Transcript ({transcript.length} Turns)</span>
            </div>
            <span className="text-[10px] font-mono text-zinc-400">Listen, Read &amp; Think Live</span>
          </div>

          {transcript.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Flame className="w-8 h-8 text-amber-500/40 mx-auto" />
              <p className="text-xs font-mono text-zinc-400">
                Click <strong className="text-amber-300">Start Live Debate</strong> above (or say <strong className="text-amber-300">"Hey Finley, start live debate"</strong>) to hear Bull, Bear, and Finley debate continuously across {rounds.length} full rounds before taking your inputs!
              </p>
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
              {transcript.map((item) => {
                const styleMap = {
                  bull: 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200',
                  bear: 'bg-rose-950/20 border-rose-500/30 text-rose-200',
                  user: 'bg-cyan-950/25 border-cyan-400/50 text-cyan-100',
                  finley: 'bg-amber-950/20 border-amber-500/30 text-amber-100',
                };
                const badgeMap = {
                  bull: 'text-emerald-400',
                  bear: 'text-rose-400',
                  user: 'text-cyan-300',
                  finley: 'text-amber-300',
                };
                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border text-xs space-y-1 ${styleMap[item.speaker] || styleMap.finley}`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className={`font-extrabold ${badgeMap[item.speaker] || 'text-amber-300'}`}>
                        [R{item.round}] {item.role}
                      </span>
                      <span className="text-zinc-500">{item.time}</span>
                    </div>
                    <p className="text-zinc-200 font-sans leading-relaxed">{item.text}</p>
                  </div>
                );
              })}
              <div ref={transcriptEndRef} />
            </div>
          )}
        </SpotlightCard>

      </div>

    </div>
  );
};
