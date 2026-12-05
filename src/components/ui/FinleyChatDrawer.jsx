import React, { useState, useRef, useEffect } from 'react';
import { 
  MessageSquare, 
  X, 
  Send, 
  Mic, 
  Sparkles, 
  Key, 
  Bot, 
  User, 
  Volume2,
  CheckCircle2,
  ChevronDown
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';
import { ENV } from '../../config/env';

export const FinleyChatDrawer = () => {
  const { 
    activeTicker, 
    tickerData, 
    speakFinley, 
    isSpeaking,
    triggerBargeIn 
  } = useFinCrew();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'finley',
      text: "Hey! I'm Finley, your FinCrew AI companion. Ask me anything about your active stock, technicals, or the Bull/Bear debate!",
      time: 'Just now',
      model: 'FinCrew Live Engine'
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [geminiApiKey, setGeminiApiKey] = useState(localStorage.getItem('fincrew_gemini_key') || ENV.GEMINI_API_KEY || '');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [isListeningMic, setIsListeningMic] = useState(false);
  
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
    sound.playSuccess();
  };

  const handleSendMessage = async (userQuery = inputText) => {
    if (!userQuery.trim() || isLoading) return;

    const trimmed = userQuery.trim();
    setInputText('');
    sound.playBeep(750);

    const userMsgObj = {
      id: Date.now(),
      sender: 'user',
      text: trimmed,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsgObj]);
    setIsLoading(true);

    try {
      const res = await fetch(`${ENV.API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          symbol: activeTicker,
          apiKey: geminiApiKey || null
        })
      });

      if (res.ok) {
        const data = await res.json();
        const finleyReply = data.reply;

        setMessages(prev => [
          ...prev,
          {
            id: Date.now() + 1,
            sender: 'finley',
            text: finleyReply,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            model: data.model
          }
        ]);

        sound.playSuccess();
        speakFinley(finleyReply);
      } else {
        throw new Error("Server error");
      }
    } catch (e) {
      // Fallback local response
      const fallbackReply = `Looking at ${activeTicker} (${tickerData.price}), RSI is ${tickerData.rsi} and sentiment is ${tickerData.sentiment}% positive. Let me know if you want to inspect the Bull case or Bear risks!`;
      setMessages(prev => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'finley',
          text: fallbackReply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          model: 'Local Fallback'
        }
      ]);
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
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                </div>
                <p className="text-[10px] text-slate-400 font-mono">
                  Context: <span className="text-cyan-300 font-bold">{activeTicker}</span> ({tickerData.price})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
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
                {geminiApiKey ? "✅ Gemini 2.0 Flash Active!" : "Without a key, Finley uses smart live-data heuristics."}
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
                  {m.text}
                </div>
                <div className="flex items-center gap-1.5 mt-1 px-1 text-[9px] text-slate-500 font-mono">
                  <span>{m.time}</span>
                  {m.model && <span>• {m.model}</span>}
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

          {/* Quick Starter Chips */}
          <div className="px-3 py-1 bg-slate-950/60 flex items-center gap-1 overflow-x-auto text-[10px] font-mono">
            {["What's the RSI?", "Explain Bear risk", "Bull case thesis"].map((chip, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(chip)}
                className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 whitespace-nowrap hover:text-cyan-300 transition-all"
              >
                {chip}
              </button>
            ))}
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
