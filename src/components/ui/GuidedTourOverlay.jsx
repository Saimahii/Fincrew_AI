import React from 'react';
import {
  Sparkles,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Pause,
  Play,
  X,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { FEATURE_TOUR_ORDER, FEATURE_TOURS } from '../../utils/guidedTour';
import { sound } from '../../utils/soundEffects';

export const GuidedTourOverlay = () => {
  const {
    tourState,
    activeTourStep,
    showFirstTimeTourPrompt,
    startTour,
    nextTourStep,
    prevTourStep,
    repeatTourStep,
    pauseTour,
    resumeTour,
    exitTour,
    dismissFirstTimeTour,
  } = useFinCrew();

  // 1. First-Time Skippable Tour Prompt (only shown once when no active tour is running)
  if (!tourState?.active && showFirstTimeTourPrompt) {
    return (
      <div className="fixed bottom-20 left-6 z-40 max-w-sm w-[calc(100vw-3rem)] glass-panel-glow rounded-2xl border border-amber-500/40 bg-[#06060A]/95 p-4 shadow-[0_0_35px_rgba(0,0,0,0.85)] pointer-events-auto animate-in fade-in slide-in-from-bottom-4 duration-200">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300">
              <HelpCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold font-mono text-amber-200">New to FinCrew AI?</h3>
              <p className="text-[10px] text-zinc-400 font-mono">Guided Tour • 0 Gemini Calls • Read-Only</p>
            </div>
          </div>
          <button
            onClick={() => {
              sound.playBeep(620);
              dismissFirstTimeTour();
            }}
            title="Skip Tour"
            className="p-1 text-zinc-400 hover:text-zinc-200 rounded-lg hover:bg-zinc-900"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed mb-3">
          Take a quick interactive tour of all 7 FinCrew AI features—including real formulas, model limits, and how to try each tool safely.
        </p>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              sound.playSuccess();
              startTour('all');
            }}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-xs font-bold font-mono hover:brightness-110 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Start Tour</span>
          </button>
          <button
            onClick={() => {
              sound.playBeep(600);
              dismissFirstTimeTour();
            }}
            className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-mono transition-all"
          >
            Skip
          </button>
        </div>
      </div>
    );
  }

  // 2. Active Guided Tour Card
  if (!tourState?.active || !activeTourStep) {
    return null;
  }

  const totalSteps = tourState.steps.length;
  const currentNum = tourState.stepIndex + 1;
  const isFirst = tourState.stepIndex === 0;
  const isLast = currentNum >= totalSteps;

  return (
    <div className="fixed bottom-20 left-6 z-40 max-w-md w-[calc(100vw-3rem)] max-h-[72vh] flex flex-col glass-panel-glow rounded-2xl border border-amber-500/40 bg-[#06060A]/95 shadow-[0_0_40px_rgba(0,0,0,0.85)] overflow-hidden pointer-events-auto animate-in fade-in slide-in-from-bottom-4 duration-200">
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-800 bg-black/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono font-bold text-amber-300 uppercase tracking-wider">
                {tourState.scope === 'all' ? `Guided Tour • Step ${currentNum}/${totalSteps}` : 'Single-Feature Tour'}
              </span>
              {tourState.paused && (
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-[9px] font-mono">
                  Paused
                </span>
              )}
            </div>
            <h3 className="text-xs font-bold text-slate-100 truncate">{activeTourStep.title}</h3>
          </div>
        </div>

        <button
          onClick={() => {
            sound.playWhoosh();
            exitTour();
          }}
          title="Exit Tour"
          className="p-1.5 text-zinc-400 hover:text-slate-100 rounded-lg hover:bg-zinc-800 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Paused Mid-Tour Banner */}
      {tourState.paused && (
        <div className="px-4 py-2 bg-cyan-500/10 border-b border-cyan-500/30 flex items-center justify-between gap-2 text-[11px] font-mono text-cyan-200">
          <span>
            {tourState.pauseReason === 'question'
              ? 'Paused for your question. Resume anytime!'
              : 'Tour paused. Ask Finley a question or resume.'}
          </span>
          <button
            onClick={() => {
              sound.playBeep(820);
              resumeTour({ speak: true });
            }}
            className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold text-[10px] hover:bg-cyan-400 transition-all shrink-0"
          >
            Resume Tour
          </button>
        </div>
      )}

      {/* Body Content */}
      <div className="p-4 overflow-y-auto space-y-2.5 text-xs leading-relaxed">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300 block mb-0.5">What It Does</span>
          <p className="text-slate-200">{activeTourStep.whatItDoes}</p>
        </div>

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 block mb-0.5">Why It’s Useful</span>
          <p className="text-slate-300">{activeTourStep.whyUseful}</p>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-1.5">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 block mb-0.5">
              How It Is Calculated (From Code)
            </span>
            <p className="text-[11px] text-slate-300 font-mono leading-snug">{activeTourStep.howCalculated}</p>
          </div>
          <div className="border-t border-slate-800 pt-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-rose-300 block mb-0.5">
              Limits & Safeguards
            </span>
            <p className="text-[11px] text-slate-400">{activeTourStep.limits}</p>
          </div>
        </div>

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-amber-200 block mb-0.5">How To Try It</span>
          <p className="text-slate-300">{activeTourStep.howToTry}</p>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-300/90 pt-1">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Scripted tour (0 Gemini calls) • Read-only demo (never places trades).</span>
        </div>
      </div>

      {/* Single-Feature Quick Jump Bar */}
      <div className="px-3 py-1.5 border-t border-zinc-800/80 bg-black/50 flex items-center gap-1 overflow-x-auto text-[10px] font-mono">
        <button
          onClick={() => {
            sound.playBeep(700);
            startTour('all');
          }}
          className={`px-2 py-0.5 rounded-md border whitespace-nowrap transition-all ${
            tourState.scope === 'all'
              ? 'bg-amber-500/20 border-amber-500/40 text-amber-200 font-bold'
              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-amber-200'
          }`}
        >
          Full Tour
        </button>
        {FEATURE_TOUR_ORDER.map((id) => {
          const item = FEATURE_TOURS[id];
          const isCurrent = activeTourStep.id === id;
          return (
            <button
              key={id}
              onClick={() => {
                sound.playBeep(720);
                startTour(id);
              }}
              className={`px-2 py-0.5 rounded-md border whitespace-nowrap transition-all ${
                isCurrent && tourState.scope === id
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-200 font-bold'
                  : isCurrent
                    ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-amber-200'
              }`}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Playback Controls */}
      <div className="px-3 py-2.5 border-t border-zinc-800 bg-black/80 flex items-center justify-between gap-1.5 font-mono text-[11px]">
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              sound.playBeep(620);
              prevTourStep({ speak: true });
            }}
            disabled={isFirst}
            title="Back"
            className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 disabled:opacity-35 disabled:cursor-not-allowed transition-all"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <button
            onClick={() => {
              sound.playBeep(740);
              repeatTourStep({ speak: true });
            }}
            title="Repeat Step"
            className="p-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-amber-200 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              sound.playBeep(700);
              if (tourState.paused) {
                resumeTour({ speak: true });
              } else {
                pauseTour('user');
              }
            }}
            title={tourState.paused ? 'Resume Tour' : 'Pause Tour'}
            className="p-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-cyan-300 transition-all"
          >
            {tourState.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              sound.playWhoosh();
              exitTour();
            }}
            className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-400 hover:text-rose-300 transition-all"
          >
            Exit
          </button>
          <button
            onClick={() => {
              sound.playSuccess();
              nextTourStep({ speak: true });
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-bold hover:brightness-110 transition-all"
          >
            <span>{isLast ? 'Finish' : 'Next'}</span>
            {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
