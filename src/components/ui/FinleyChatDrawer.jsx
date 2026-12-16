import React, { useState, useRef, useEffect } from 'react';
import { 
  MessageSquare, 
  X, 
  Send, 
  Mic, 
  Sparkles, 
  Key, 
  Trash2,
  Bot, 
  User, 
  Volume2,
  VolumeX,
  CheckCircle2,
  ChevronDown,
  AlertTriangle
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';
import { ENV } from '../../config/env';
import { deriveFinleyStatus, deriveFallbackBanner } from '../../utils/finleyStatus';

export const FinleyChatDrawer = () => {
  const { 
    activeTicker, 
    tickerData, 
    speakFinley, 
    stopSpeech,
    isSpeaking,
    isListening,
    isThinking,
    isLiveConnected,
    lastFallbackState,
    setLastFallbackState,
    triggerBargeIn,
    geminiModel,
    hasGeminiKey,
    processFinleyInput,
    chatMessages,
    pendingConfirmation
  } = useFinCrew();

  const [isOpen, setIsOpen] = useState(false);
  const messages = chatMessages;
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState(localStorage.getItem('fincrew_gemini_key') || ENV.GEMINI_API_KEY || '');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);

  const liveStatus = deriveFinleyStatus({
    isListening: isListening || isListeningMic,
    isThinking: isThinking || isLoading,
    isSpeaking,
  });

  const fallbackBanner = deriveFallbackBanner({
    isLiveConnected,
    hasGeminiKey,
    hasLocalApiKey: Boolean(geminiApiKey),
    lastFallbackState,
    geminiModel,
  });

  const statusPillClass = {
    listening: 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse',
    thinking: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 animate-pulse',
    speaking: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    ready: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  }[liveStatus.state];
  
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSaveKey = (key) => {
    setGeminiApiKey(key);
    localStorage.setItem('fincrew_gemini_key', key);
    if (key.trim() && setLastFallbackState) {
      setLastFallbackState({ active: false, reason: null });
    }
    sound.playSuccess();
  };

  const handleSendMessage = async (userQuery = inputText) => {
    if (!userQuery.trim() || isLoading) return;

    const trimmed = userQuery.trim();
    setInputText('');
    if (isSpeaking) {
      stopSpeech();
    }
    setIsListeningMic(false);
    sound.playBeep(750);
    setIsLoading(true);

    try {
      await processFinleyInput(trimmed, { source: 'chat', speak: true });
      sound.playSuccess();
    } catch (e) {
      const fallbackReply = `Looking at ${activeTicker} (${tickerData.price}), RSI is ${tickerData.rsi} and sentiment is ${tickerData.sentiment}% positive. Let me know if you want to inspect the Bull case or Bear risks!`;
      speakFinley(fallbackReply);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMicVoice = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      handleSendMessage("Explain the key findings for this asset.");
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListeningMic(true);
      sound.playBeep(900);
    };

    recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setIsListeningMic(false);
      handleSendMessage(transcript);
    };

    recognition.onerror = () => setIsListeningMic(false);
    recognition.onend = () => setIsListeningMic(false);

    try {
      recognition.start();
    } catch (err) {
      setIsListeningMic(false);
    }
  };

  return (
    <div className="fixed bottom-16 right-6 z-40 pointer-events-auto">
      
      {/* Floating Toggle Bubble */}
      {!isOpen && (
        <button
          onClick={() => {
            sound.playWhoosh();
            setIsOpen(true);
          }}
          className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-500 via-sky-500 to-blue-600 text-slate-950 font-bold font-mono text-xs shadow-[0_0_25px_rgba(0,242,254,0.6)] hover:scale-105 active:scale-95 transition-all group"
        >
          <div className="w-6 h-6 rounded-lg bg-slate-950/80 flex items-center justify-center text-cyan-400">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
          </div>
          <span>Chat with Finley</span>
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
        </button>
      )}

      {/* Floating Glassmorphic Chat Window */}
      {isOpen && (
        <div className="w-80 sm:w-96 h-[480px] glass-panel-glow rounded-2xl border border-cyan-500/40 flex flex-col shadow-[0_0_40px_rgba(0,0,0,0.8)] overflow-hidden select-text animate-in fade-in slide-in-from-bottom-5 duration-200">
          
          {/* Top Bar */}
          <div className="px-4 py-3 border-b border-slate-700/80 bg-slate-950/80 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 p-[1px] flex items-center justify-center">
                <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold font-mono text-slate-100">Finley Companion</h3>
                  <span
                    data-status={liveStatus.state}
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold uppercase ${statusPillClass}`}
                  >
                    {liveStatus.label}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 font-mono truncate max-w-[190px]">
                  <span className="text-cyan-300 font-bold">{activeTicker}</span> ({tickerData.price}) • {geminiModel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {isSpeaking && (
                <button
                  onClick={() => {
                    sound.playBeep(520);
                    stopSpeech();
                  }}
                  title="Stop Finley Speaking"
                  className="p-1.5 rounded-lg border bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30 transition-all"
                >
                  <VolumeX className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                onClick={() => handleSendMessage('clear chat history')}
                disabled={isLoading || messages.length <= 1}
                title="Clear Chat History"
                className="p-1.5 rounded-lg border bg-slate-900 text-slate-400 border-slate-700 hover:text-rose-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setShowKeyInput(!showKeyInput)}
                title="Connect Free Gemini API Key"
                className={`p-1.5 rounded-lg border transition-all ${
                  geminiApiKey 
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                    : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-cyan-300'
                }`}
              >
                <Key className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  sound.playWhoosh();
                  setIsOpen(false);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Phase E: Visible Rule-Based Fallback Banner */}
          {fallbackBanner.visible && (
            <div
              role="status"
              className="px-3 py-2 bg-amber-500/15 border-b border-amber-500/35 flex items-center justify-between gap-2 text-[10px] font-mono text-amber-200"
            >
              <div className="flex items-start gap-1.5 min-w-0">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-bold block">{fallbackBanner.title}</span>
                  <span className="text-amber-300/90 text-[9px] block truncate" title={fallbackBanner.reason}>
                    {fallbackBanner.reason}
                  </span>
                </div>
              </div>
              {fallbackBanner.needsKey && (
                <button
                  type="button"
                  onClick={() => setShowKeyInput(true)}
                  className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[9px] font-bold shrink-0 transition-all"
                >
                  Add Key
                </button>
              )}
            </div>
          )}

          {/* Optional Gemini API Key Drawer */}
          {showKeyInput && (
            <div className="p-3 bg-slate-950 border-b border-slate-800 space-y-2 text-[11px] font-mono">
              <div className="flex items-center justify-between text-slate-300">
                <span>Free Google Gemini Key:</span>
                <a 
                  href="https://aistudio.google.com/" 
                  target="_blank" 
                  rel="noreferrer"
                  className="text-cyan-400 underline text-[10px]"
                >
                  Get Free Key
                </a>
              </div>
              <input
                type="password"
                placeholder="Paste Gemini API Key here (optional)..."
                value={geminiApiKey}
                onChange={(e) => handleSaveKey(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-slate-100 text-xs focus:outline-none focus:border-cyan-400"
              />
              <p className="text-[9px] text-slate-500">
                {geminiApiKey || hasGeminiKey
                  ? `✅ Google Gemini (${geminiModel}) configured (rule-based fallback stays active on API errors).`
                  : `Rule-Based Fallback active (no GEMINI_API_KEY configured). Model default: ${geminiModel}.`}
              </p>
            </div>
          )}

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] p-3 rounded-2xl leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-slate-950 font-medium rounded-tr-none'
                      : 'bg-slate-900/90 border border-slate-800 text-slate-200 rounded-tl-none font-sans'
                  }`}
                >
                  <div className="whitespace-pre-line">{m.text}</div>
                  {m.sender === 'finley' && m.screenData && (m.screenData.price || m.screenData.portfolio) && (
                    <div className="mt-2 p-2 rounded-xl bg-slate-950/80 border border-slate-800 text-[10px] font-mono space-y-1">
                      {m.screenData.price && (
                        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-300">
                          <span>Price: <strong className="text-amber-300">{m.screenData.price}</strong> ({m.screenData.change})</span>
                          <span>RSI-14: <strong className="text-blue-300">{m.screenData.rsi}</strong></span>
                          <span>50-DMA: <strong className="text-slate-100">{m.screenData.dma50}</strong></span>
                          <span>P/E: <strong className="text-slate-100">{m.screenData.pe}</strong></span>
                          {m.screenData.forecast && (
                            <span className="col-span-2 text-emerald-300">
                              90D GBM: P10 {m.screenData.forecast.p10Target} | P50 {m.screenData.forecast.p50Target} | P90 {m.screenData.forecast.p90Target}
                            </span>
                          )}
                        </div>
                      )}
                      {m.screenData.portfolio && (
                        <div className="text-cyan-300 border-t border-slate-800 pt-1">
                          Cash: ${Number(m.screenData.portfolio.cashUSD || 0).toLocaleString('en-US')} / ₹{Number(m.screenData.portfolio.cashINR || 0).toLocaleString('en-IN')} | Open: {m.screenData.portfolio.openPositions ?? 0}
                        </div>
                      )}
                      <div className="text-[9px] text-slate-500 border-t border-slate-800 pt-1">
                        Fetched: {m.screenData.fetchedLabel} • Quotes may be delayed.
                        {m.screenData.isStale && <span className="text-amber-300 ml-1.5 font-bold">• [STALE]</span>}
                        {Array.isArray(m.screenData.missingFields) && m.screenData.missingFields.length > 0 && (
                          <span className="text-rose-300 ml-1.5">• Missing: {m.screenData.missingFields.join(', ')}</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 mt-1 px-1 text-[9px] text-slate-500 font-mono flex-wrap">
                  <span>{m.time}</span>
                  {m.model && <span>• {m.model}</span>}
                  {m.toolUsed && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                      Tool: {m.toolUsed}
                    </span>
                  )}
                  {m.sender === 'finley' && m.usedFallback && (
                    <span
                      title={m.fallbackReason || 'Rule-based fallback active'}
                      className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    >
                      Fallback{m.fallbackReason ? `: ${m.fallbackReason}` : ''}
                    </span>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono p-2">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                <span>Finley is analyzing and thinking...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Starter Chips (or Confirm / Cancel bar when a trade/reset awaits confirmation) */}
          <div className="px-3 py-1 bg-slate-950/60 flex items-center gap-1 overflow-x-auto text-[10px] font-mono">
            {pendingConfirmation ? (
              <>
                <button
                  onClick={() => handleSendMessage('confirm')}
                  className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold whitespace-nowrap transition-all"
                >
                  Confirm
                </button>
                <button
                  onClick={() => handleSendMessage('cancel')}
                  className="px-2.5 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-bold whitespace-nowrap transition-all"
                >
                  Cancel
                </button>
              </>
            ) : (
              ["Explain RSI", "Should I invest in NVDA?", "Explain Bear risk", "Teach me this app"].map((chip, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(chip)}
                  className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 whitespace-nowrap hover:text-cyan-300 transition-all"
                >
                  {chip}
                </button>
              ))
            )}
          </div>

          {/* Input Bar */}
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 border-t border-slate-800 bg-slate-950/90 flex items-center gap-2"
          >
            <input
              type="text"
              placeholder={`Ask Finley about ${activeTicker}...`}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700/80 focus:border-cyan-400 rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none font-sans"
            />

            <button
              type="button"
              onClick={handleMicVoice}
              title="Speak with voice"
              className={`p-2 rounded-xl border transition-all ${
                isListeningMic
                  ? 'bg-rose-500 text-white shadow-[0_0_15px_rgba(244,63,94,0.7)] animate-pulse'
                  : 'bg-slate-900 text-slate-400 hover:text-amber-300 border-slate-700'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>

            <button
              type="submit"
              disabled={!inputText.trim() || isLoading}
              className="p-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-[0_0_10px_rgba(0,242,254,0.4)]"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

        </div>
      )}

    </div>
  );
};
