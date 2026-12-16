import React from 'react';
import { 
  Mic, 
  Sparkles, 
  Camera, 
  Volume2,
  Radio,
  Power,
  ShieldAlert,
  Play,
  VolumeX,
  Headphones,
  AlertTriangle
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';
import { ENV } from '../../config/env';
import { deriveFinleyStatus, deriveFallbackBanner } from '../../utils/finleyStatus';

export const FinleyVoiceHUD = () => {
  const {
    isSpeaking,
    activeSpeakerPersona,
    finleyText,
    isListening,
    isThinking,
    isLiveConnected,
    hasGeminiKey,
    geminiModel,
    lastFallbackState,
    triggerBargeIn,
    triggerPushToTalk,
    testSpeakerVoice,
    audioLevel,
    cameraFocus,
    setCameraFocus,
    wakeWordActive,
    setWakeWordActive,
    wakeWordStatus,
    micPermissionGranted,
    requestMicPermission,
    liveHeardTranscript,
    isVoiceGuideOpen,
    setIsVoiceGuideOpen,
    voiceMuted,
    setVoiceMuted
  } = useFinCrew();

  const hasLocalApiKey = Boolean(
    (typeof window !== 'undefined' && localStorage.getItem('fincrew_gemini_key')) || ENV.GEMINI_API_KEY
  );
  const hudStatus = deriveFinleyStatus({ isListening, isThinking, isSpeaking });
  const fallbackBanner = deriveFallbackBanner({
    isLiveConnected,
    hasGeminiKey,
    hasLocalApiKey,
    lastFallbackState,
    geminiModel,
  });

  const handleMicEnableClick = () => {
    sound.playWakeChime();
    requestMicPermission();
  };

  const quickQuestions = [
    { label: "Live Debate", query: "Start live debate" },
    { label: "What is RSI?", query: "What is the RSI of this asset?" },
    { label: "Bull Thesis", query: "Explain the Bull case thesis" },
    { label: "Run Pipeline", query: "Run full pipeline" }
  ];

  return (
    <div className="w-full relative z-30 px-3 sm:px-6 py-2.5 bg-[#06060A]/95 backdrop-blur-2xl border-t border-amber-500/30 flex flex-col lg:flex-row items-center justify-between gap-3 shadow-[0_-10px_35px_rgba(0,0,0,0.9)]">
      
      {/* 1. Mic / Wake-Word Status & Test Voice Controls */}
      <div className="flex items-center gap-2 font-mono text-xs w-full lg:w-auto justify-between sm:justify-start flex-wrap">
        
        {/* Primary Mic / Wake-Word Activation Button */}
        {!micPermissionGranted ? (
          <button
            onClick={handleMicEnableClick}
            title="Click to grant mic permission so you can talk to Finley"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-500 to-amber-500 text-slate-950 font-extrabold border border-amber-300 shadow-[0_0_25px_rgba(212,175,55,0.7)] animate-pulse hover:scale-105 transition-all text-xs"
          >
            <Mic className="w-4 h-4 animate-bounce text-slate-950" />
            <span>🎙️ Click to Enable "Hey Finley"</span>
          </button>
        ) : (
          <button
            onClick={() => {
              sound.playWakeChime();
              setWakeWordActive(!wakeWordActive);
            }}
            title={wakeWordActive ? 'Wake-Word Active: Just say "Hey Finley" anytime' : 'Click to re-activate wake-word'}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all ${
              wakeWordActive
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:text-zinc-200'
            }`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${wakeWordActive ? 'bg-emerald-400 animate-ping' : 'bg-zinc-600'}`} />
            <span className="font-bold">{wakeWordActive ? '🟢 "Hey Finley" Active' : '⚪ Wake Word Off'}</span>
          </button>
        )}

        {/* Test Speaker Button */}
        <button
          onClick={testSpeakerVoice}
          title="Click to test Finley speaker voice output"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:border-amber-400 transition-all text-xs"
        >
          <Volume2 className="w-3.5 h-3.5 text-amber-400" />
          <span>🔊 Test Voice</span>
        </button>

        {/* Voice Commands Guide Button */}
        <button
          onClick={() => {
            sound.playWhoosh();
            setIsVoiceGuideOpen(true);
          }}
          title="Click or say 'Hey Finley, show commands' to view all voice commands"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-amber-300 border border-zinc-700 hover:border-amber-500/40 transition-all text-xs"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
          <span>🎙️ Commands Guide</span>
        </button>

        {/* 3D Camera Switcher (Desktop) */}
        <div className="hidden xl:flex items-center gap-1 bg-black/60 p-1 rounded-xl border border-zinc-800 text-[11px]">
          <Camera className="w-3.5 h-3.5 text-amber-400 ml-1.5 mr-1" />
          {[
            { id: 'core', label: 'Core' },
            { id: 'researcher', label: 'Researcher' },
            { id: 'analyst', label: 'Analyst' },
            { id: 'debate', label: 'Debate' },
            { id: 'watcher', label: 'Watcher' },
          ].map((v) => (
            <button
              key={v.id}
              onClick={() => {
                sound.playWhoosh();
                setCameraFocus(v.id);
              }}
              className={`px-2 py-0.5 rounded-lg transition-all ${
                cameraFocus === v.id
                  ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30'
                  : 'text-zinc-400 hover:text-amber-200'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>

      </div>

      {/* 2. Center Subtitle & Real-time Live Hearing Waveform */}
      <div className="flex-1 max-w-2xl w-full flex items-center gap-3 bg-black/80 px-3.5 py-2 rounded-2xl border border-amber-500/20 shadow-inner">
        
        {/* Animated Gold Audio Spectrum Bars */}
        <div className="flex items-center gap-0.5 h-6">
          {[0.3, 0.7, 0.9, 0.5, 0.8, 1.0, 0.6, 0.4, 0.7, 0.9, 0.3].map((h, i) => (
            <div
              key={i}
              className={`w-1 rounded-full transition-all duration-75 ${
                isListening 
                  ? 'bg-gradient-to-t from-rose-500 to-amber-400' 
                  : 'bg-gradient-to-t from-amber-500 to-yellow-300'
              }`}
              style={{
                height: `${Math.max(4, h * (audioLevel * 24))}px`,
                opacity: isSpeaking || isListening ? 1.0 : 0.25,
              }}
            />
          ))}
        </div>

        {/* Live Narration / Hearing Transcript Readout */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {hudStatus.state === 'listening' ? (
              <span className="text-[10px] font-bold font-mono text-rose-400 uppercase tracking-wider flex items-center gap-1 animate-pulse">
                <Mic className="w-3 h-3 text-rose-400" />
                Listening:
              </span>
            ) : hudStatus.state === 'thinking' ? (
              <span className="text-[10px] font-bold font-mono text-cyan-300 uppercase tracking-wider flex items-center gap-1 animate-pulse">
                <Sparkles className="w-3 h-3 text-cyan-400 animate-spin" />
                Thinking:
              </span>
            ) : hudStatus.state === 'speaking' ? (
              <span className={`text-[10px] font-bold font-mono uppercase tracking-wider flex items-center gap-1 ${
                activeSpeakerPersona === 'bull'
                  ? 'text-emerald-300'
                  : activeSpeakerPersona === 'bear'
                    ? 'text-rose-300'
                    : 'text-amber-300'
              }`}>
                <Sparkles className="w-3 h-3 animate-spin" />
                {activeSpeakerPersona === 'bull'
                  ? 'Bull Agent Speaking:'
                  : activeSpeakerPersona === 'bear'
                    ? 'Bear Agent Speaking:'
                    : 'Speaking:'}
              </span>
            ) : (
              <span className="text-[10px] font-bold font-mono text-zinc-400 uppercase tracking-wider flex items-center gap-1">
                <Headphones className="w-3 h-3 text-amber-400" />
                Finley Ready:
              </span>
            )}

            {fallbackBanner.visible && (
              <span
                title={`${fallbackBanner.title}: ${fallbackBanner.reason}`}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[9px] font-mono font-bold"
              >
                <AlertTriangle className="w-2.5 h-2.5" />
                <span>Fallback Active</span>
              </span>
            )}
            
            <span className="text-[9px] font-mono text-zinc-500 truncate">
              {wakeWordStatus}
            </span>
          </div>

          <p className="text-xs text-zinc-100 truncate font-sans">
            {isListening && liveHeardTranscript ? (
              <span className="text-amber-200 font-semibold italic">"{liveHeardTranscript}"</span>
            ) : (
              finleyText
            )}
          </p>
        </div>

      </div>

      {/* 3. Direct Push-to-Talk Mic & Quick Suggestion Chips */}
      <div className="flex items-center gap-2 w-full lg:w-auto justify-end flex-wrap">
        
        {/* Quick Voice Prompt Suggestions */}
        <div className="hidden sm:flex items-center gap-1.5">
          {quickQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => triggerBargeIn(q.query)}
              className="px-2.5 py-1 text-[11px] font-mono bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 hover:text-amber-200 hover:border-amber-500/40 rounded-xl border border-zinc-800 transition-all truncate"
              title={`Ask Finley: "${q.query}"`}
            >
              💬 {q.label}
            </button>
          ))}
        </div>

        {/* Dedicated Push-to-Talk Button */}
        <button
          onClick={triggerPushToTalk}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-mono font-bold transition-all shadow-md ${
            isListening
              ? 'bg-rose-500 text-white shadow-[0_0_20px_rgba(244,63,94,0.7)] animate-bounce'
              : 'bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 shadow-[0_0_20px_rgba(212,175,55,0.4)] hover:shadow-[0_0_30px_rgba(212,175,55,0.7)]'
          }`}
          title="Click to speak your question directly without wake-word"
        >
          <Mic className={`w-4 h-4 ${isListening ? 'animate-spin' : ''}`} />
          <span>{isListening ? 'Listening...' : 'Push to Talk'}</span>
        </button>

      </div>

    </div>
  );
};

