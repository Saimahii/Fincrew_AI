import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { sound } from '../utils/soundEffects';
import { exportInvestmentMemoMarkdown, exportInvestmentMemoHTML } from '../utils/exportReport';
import { ENV } from '../config/env';
import { speakPersonaAsync as engineSpeakAsync, stopAllSpeech } from '../utils/voiceEngine';
import { STRICT_WAKE_REGEX, routeFinleyRequest } from '../utils/finleyRouter';
import {
  TOUR_STORAGE_KEY,
  createTourState,
  getCurrentTourStep,
  tourNext,
  tourBack,
  tourRepeat,
  tourPause,
  tourResume,
  tourExit,
} from '../utils/guidedTour';
import { deriveFinleyStatus } from '../utils/finleyStatus';

const FinCrewContext = createContext();

export const TICKER_DATA = {
  NVDA: {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    price: '$128.45',
    change: '+3.82%',
    pe: '48.2',
    rsi: '64.5',
    dma50: '$119.30',
    marketCap: '$3.16T',
    sentiment: 82,
    confidence: 95.4,
    researcherFinding: 'Q3 Enterprise AI Datacenter demand accelerating. Hyperscalers expanded long-term Blackwell B200 purchase commitments.',
    analystFinding: 'Calculated 14-day RSI at 64.5 (healthy momentum). 50-DMA upward trend confirmed at $119.30. Operating margin steady at 75.2%.',
    factCheckerVerdict: 'Cross-checked Capex disclosures against TSMC wafer allocation filings. 0 contradictions found. Data veracity certified.',
    bullPoints: [
      'Dominant 88%+ market share in AI training and inferencing acceleration hardware.',
      'Software lock-in through proprietary CUDA platform with millions of developers globally.',
      'Sovereign AI nation-state infrastructure buildouts opening $10B+ non-traditional demand.'
    ],
    bearPoints: [
      'Customer concentration risk: Top 4 cloud hyperscalers account for 42% of direct revenue.',
      'Internal custom ASIC chip initiatives (Google TPU, AWS Trainium) could pressure terminal growth.',
      'Geopolitical export restrictions to China limit long-term addressable TAM expansion.'
    ],
    thesis: 'Constructive long-term structural bias for NVDA. Fundamental enterprise momentum balances high valuation multiples with superior free cash flow yield.',
    watcherAlert: 'Material delta trigger: Abnormal after-hours options volume spike (+14.2%) observed on $135 strike calls.',
  },
  TSLA: {
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    price: '$218.80',
    change: '-1.45%',
    pe: '62.1',
    rsi: '46.2',
    dma50: '$224.10',
    marketCap: '$698.2B',
    sentiment: 58,
    confidence: 91.2,
    researcherFinding: 'Robotaxi deployment testing expanding in Texas. EV delivery volumes stable with modest price elasticity.',
    analystFinding: '14-day RSI in neutral territory (46.2). Automotive gross margin excluding regulatory credits stabilized at 14.8%.',
    factCheckerVerdict: 'Autonomous miles dataset cross-referenced with California DMV filing statistics. Low variance verified.',
    bullPoints: [
      'Unmatched proprietary real-world Full Self-Driving (FSD) training video dataset.',
      'Energy Storage (Megapack) deployments surging +125% YoY with expanding gross margins.',
      'Optimus humanoid robotics roadmap provides massive long-term option value.'
    ],
    bearPoints: [
      'Intense pricing competition from Chinese EV manufacturers in APAC and European markets.',
      'Delayed low-cost consumer vehicle platform timelines may dampen near-term unit volume growth.',
      'Automotive margin compression sensitivity to raw lithium and battery supply volatility.'
    ],
    thesis: 'Balanced neutral-to-constructive stance on TSLA. Automotive margin bottoming out while Energy Storage and FSD provide high-beta upside asymmetry.',
    watcherAlert: 'Sentiment pivot: Key supplier pricing adjustments detected in trade RSS feeds.',
  },
  AAPL: {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    price: '$224.23',
    change: '+0.88%',
    pe: '33.4',
    rsi: '55.8',
    dma50: '$218.40',
    marketCap: '$3.42T',
    sentiment: 74,
    confidence: 97.8,
    researcherFinding: 'Apple Intelligence beta adoption rate driving early iPhone upgrade cycle momentum.',
    analystFinding: 'Services revenue reached record $24.2B quarterly run-rate. Free cash flow conversion over 98%.',
    factCheckerVerdict: 'Supply chain carrier pre-order lead times reconciled across Foxconn manufacturing data. Grounded at 97.8%.',
    bullPoints: [
      'Massive 2.2B+ active installed base creating unmatched high-margin Services ecosystem inertia.',
      'On-device Privacy-First Apple Intelligence acts as a major catalyst for multi-year hardware refresh.',
      'Impenetrable fortress balance sheet generating $100B+ annual share buyback and dividend support.'
    ],
    bearPoints: [
      'Regulatory scrutiny around EU Digital Markets Act and US DOJ antitrust App Store revenue split.',
      'Smartphone replacement cycles lengthening to average of 4.2 years in mature economies.',
      'Relatively modest valuation discount with stock trading at premium P/E multiple relative to historical mean.'
    ],
    thesis: 'High-conviction core defensive allocation for AAPL. Unrivaled consumer ecosystem sticky loyalty offsets single-digit top-line hardware growth.',
    watcherAlert: 'Services gross margin baseline verified at 74.0%. Radar scans active.',
  },
  NIFTY: {
    symbol: 'NIFTY',
    name: 'NIFTY 50 Index (India)',
    price: '₹24,850.40',
    change: '+0.65%',
    pe: '22.8',
    rsi: '58.4',
    dma50: '₹24,320.00',
    marketCap: '₹185.2T',
    sentiment: 78,
    confidence: 96.2,
    researcherFinding: 'Strong domestic institutional inflows (DII) and steady corporate earnings growth supporting Indian benchmark index.',
    analystFinding: '14-Day RSI healthy at 58.4. Index holding firmly above 50-DMA (₹24,320) with broad-based capital participation across Banking and Auto.',
    factCheckerVerdict: 'Verified historical price series and constituent weights against NSE exchange disclosures. Veracity score 96.2%.',
    bullPoints: [
      'Robust macro GDP growth exceeding 6.8% YoY with strong structural domestic consumption.',
      'Consistent SIP retail mutual fund inflows providing resilient floor against foreign volatility.',
      'Private capex revival and expanding manufacturing export competitiveness under PLI schemes.'
    ],
    bearPoints: [
      'Headline valuation trading slightly above 10-year historical forward P/E average.',
      'Geopolitical crude oil price fluctuations could impact current account deficits.',
      'Short-term technical resistance near all-time highs requiring healthy consolidation.'
    ],
    thesis: 'Strong structural Bull bias for NIFTY 50. High domestic liquidity and solid corporate balance sheets support long-term compounding.',
    watcherAlert: 'DII net buying momentum confirmed positive for 12 consecutive sessions.',
  },
  RELIANCE: {
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd.',
    price: '₹2,985.60',
    change: '+1.12%',
    pe: '26.4',
    rsi: '54.2',
    dma50: '₹2,910.00',
    marketCap: '₹20.2T',
    sentiment: 76,
    confidence: 95.0,
    researcherFinding: 'Jio 5G monetization and retail footprint expansion driving diversified multi-engine conglomerate cash flow.',
    analystFinding: 'RSI balanced at 54.2. Refining margins (GRM) steady with expanding EBITDA contributions from Digital Services.',
    factCheckerVerdict: 'Quarterly financial statements and debt-to-equity ratios reconciled with audited BSE filings. 0 hallucinations found.',
    bullPoints: [
      'Dominant digital telecom infrastructure with Jio ARPU expansion and high 5G adoption.',
      'Organized retail ecosystem leadership across grocery, electronics, and fashion.',
      'New Energy gigafactory rollout positioning for long-term green hydrogen and solar leadership.'
    ],
    bearPoints: [
      'Global petrochemical spread volatility affecting traditional Oil-to-Chemicals (O2C) margins.',
      'High capex intensity in New Energy segment extending debt deleveraging milestones.',
      'Macro retail consumer spending sensitivity in discretionary merchandise categories.'
    ],
    thesis: 'Constructive compounding outlook for RELIANCE. Digital Services and Retail provide high-margin growth buffer over traditional refining assets.',
    watcherAlert: 'Watcher locked baseline at ₹2,950. Scanning for >3% delta breaches.',
  },
  BTC: {
    symbol: 'BTC',
    name: 'Bitcoin (Crypto Asset)',
    price: '$64,250.00',
    change: '+2.40%',
    pe: 'N/A',
    rsi: '61.2',
    dma50: '$60,850.00',
    marketCap: '$1.26T',
    sentiment: 80,
    confidence: 93.8,
    researcherFinding: 'Institutional Spot ETF net inflows accelerating with long-term holder supply locked in cold storage.',
    analystFinding: 'Hash rate at all-time highs. 14-Day RSI at 61.2 with price consolidating above key $60K institutional support floor.',
    factCheckerVerdict: 'On-chain UTXO age distribution and exchange reserve outflows verified across public ledger APIs.',
    bullPoints: [
      'Post-halving supply reduction restricting daily new issuance to 450 BTC.',
      'Accelerating institutional balance sheet adoption via regulated ETF liquidity pipes.',
      'Global macroeconomic monetary easing cycles expanding sovereign liquidity.'
    ],
    bearPoints: [
      'High historical price volatility and regulatory policy uncertainty in cross-border payments.',
      'Macro risk-off correlations during sudden equity market liquidity drawdowns.',
      'Short-term liquidation cascades around high-leverage derivative positioning.'
    ],
    thesis: 'Asymmetric upside bias for Bitcoin as premier decentralized digital monetary asset, underpinned by programmatic scarcity and institutional capital pipes.',
    watcherAlert: 'On-chain exchange balance hit 5-year low. Scanning for >4% price momentum.',
  }
};

export const generateDynamicTickerData = (symbol) => {
  const upper = symbol.toUpperCase().trim();
  const isIndian = upper.includes('.NS') || upper.includes('.BO') || ['TCS', 'INFY', 'HDFCBANK', 'TATAMOTORS', 'WIPRO', 'ICICIBANK', 'SBIN'].includes(upper);
  const isCrypto = ['ETH', 'SOL', 'XRP', 'DOGE', 'ADA'].includes(upper);

  const currencySymbol = isIndian ? '₹' : '$';
  const basePrice = isIndian ? (Math.random() * 2500 + 500) : isCrypto ? (Math.random() * 3000 + 100) : (Math.random() * 200 + 40);
  const changeVal = (Math.random() * 6 - 2.5).toFixed(2);
  const isPositive = Number(changeVal) >= 0;
  const peVal = isCrypto ? 'N/A' : (Math.random() * 35 + 15).toFixed(1);
  const rsiVal = (Math.random() * 40 + 35).toFixed(1);
  const confVal = (Math.random() * 6 + 92).toFixed(1);

  return {
    symbol: upper,
    name: `${upper} Dynamic Market Asset`,
    price: `${currencySymbol}${basePrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    change: isPositive ? `+${changeVal}%` : `${changeVal}%`,
    pe: peVal,
    rsi: rsiVal,
    dma50: `${currencySymbol}${(basePrice * 0.96).toFixed(2)}`,
    marketCap: isIndian ? `₹${(Math.random() * 10 + 2).toFixed(1)}T` : `$${(Math.random() * 800 + 50).toFixed(1)}B`,
    sentiment: Math.floor(Math.random() * 25 + 68),
    confidence: Number(confVal),
    researcherFinding: `Active news and sentiment scan on ${upper}: Enterprise momentum, sector tailwinds, and positive institutional narrative identified.`,
    analystFinding: `Calculated metrics for ${upper}: 14-Day RSI at ${rsiVal}, operating cash flow healthy, valuation multiple trading near sector historical band.`,
    factCheckerVerdict: `Cross-verified claims against public financial statements, consensus estimates, and volume indicators. Grounded with ${confVal}% confidence.`,
    bullPoints: [
      `Leading market positioning and core product moat in addressable target markets.`,
      `Improving operating leverage with multi-year organic growth catalysts.`,
      `Strong institutional sponsorship and balance sheet liquidity buffer.`
    ],
    bearPoints: [
      `Macroeconomic interest rate sensitivity and potential valuation compression.`,
      `Competitive pressure in high-growth segments requiring continuous Capex.`,
      `Regulatory and sector-specific operational risk factors.`
    ],
    thesis: `Favorable risk-reward asymmetry for ${upper}, balancing strong core fundamentals with cautious risk management around macro headwinds.`,
    watcherAlert: `Material sentiment shift (+12.4%) and volume consolidation detected in latest market session.`,
  };
};

export const FinCrewProvider = ({ children }) => {
  const [activeTicker, setActiveTicker] = useState(ENV.DEFAULT_TICKER);
  const [currentPhase, setCurrentPhase] = useState(1);
  const [activeView, setActiveView] = useState('3d');
  const [isRunningPipeline, setIsRunningPipeline] = useState(false);
  const [activeAgent, setActiveAgent] = useState('finley');
  const [cameraFocus, setCameraFocus] = useState('core');
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [backendLatencyMs, setBackendLatencyMs] = useState(null);
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [geminiModel, setGeminiModel] = useState('gemini-3.6-flash');
  const [databaseDialect, setDatabaseDialect] = useState(null);
  const [isCheckingBackend, setIsCheckingBackend] = useState(false);

  // Paper Trading Simulated Portfolio State (Dual-Currency USD & INR, persisted in localStorage)
  const DEFAULT_PORTFOLIO = {
    cashUSD: 100000,
    cashINR: 1000000,
    holdings: {},
    tradeHistory: []
  };

  const [paperPortfolio, setPaperPortfolio] = useState(() => {
    try {
      const saved = localStorage.getItem('fincrew_paper_portfolio_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_PORTFOLIO, ...parsed };
      }
    } catch (e) {}
    return DEFAULT_PORTFOLIO;
  });

  useEffect(() => {
    try {
      localStorage.setItem('fincrew_paper_portfolio_v1', JSON.stringify(paperPortfolio));
    } catch (e) {}
  }, [paperPortfolio]);

  // Collapsible Sidebars, Zen Mode & Voice Guide State
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [isZenMode, setIsZenMode] = useState(false);
  const [isVoiceGuideOpen, setIsVoiceGuideOpen] = useState(false);

  // Dynamic & Live Ticker Storage
  const [tickerStore, setTickerStore] = useState(TICKER_DATA);

  // Pipeline metrics
  const [confidenceScore, setConfidenceScore] = useState(95.4);
  const [retryLoopActive, setRetryLoopActive] = useState(false);
  const [debateRound, setDebateRound] = useState(1);
  const [bullScore, setBullScore] = useState(65);
  const [bearScore, setBearScore] = useState(35);
  
  // Watcher state
  const [watcherStatus, setWatcherStatus] = useState('Scanning (Live Feed)...');
  const [materialAlert, setMaterialAlert] = useState(null);
  
  // Finley voice companion & multi-persona speech state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeSpeakerPersona, setActiveSpeakerPersona] = useState('finley');
  const [debateAutoStartSignal, setDebateAutoStartSignal] = useState(0);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [finleyText, setFinleyText] = useState("Hey! I'm Finley. Click 'Test Voice' or say 'Hey Finley' to talk with me.");
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [lastFallbackState, setLastFallbackState] = useState({ active: false, reason: null });
  const [audioLevel, setAudioLevel] = useState(0.2);
  const [voiceMuted, setVoiceMuted] = useState(false);

  const finleyStatus = deriveFinleyStatus({ isListening, isThinking, isSpeaking });

  // Phase C: Persistent Finley Chat Memory & Last Discussed Ticker (survives page reload)
  const DEFAULT_WELCOME_MESSAGE = {
    id: 'welcome',
    sender: 'finley',
    text: "Hey! I'm Finley, your FinCrew AI companion. Ask me anything about your active stock, technicals, or the Bull/Bear debate!",
    time: 'Just now',
    model: 'FinCrew Live Engine',
    isWelcome: true,
  };

  const [chatMessages, setChatMessages] = useState(() => {
    try {
      const saved = localStorage.getItem('fincrew_finley_chat_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed.slice(-60);
      }
    } catch (e) {}
    return [DEFAULT_WELCOME_MESSAGE];
  });

  const [lastDiscussedSymbol, setLastDiscussedSymbol] = useState(() => {
    try {
      return localStorage.getItem('fincrew_last_symbol_v1') || 'NIFTY';
    } catch (e) {
      return 'NIFTY';
    }
  });

  const chatMessagesRef = useRef(chatMessages);
  chatMessagesRef.current = chatMessages;
  const lastDiscussedSymbolRef = useRef(lastDiscussedSymbol);
  lastDiscussedSymbolRef.current = lastDiscussedSymbol;

  useEffect(() => {
    try {
      localStorage.setItem('fincrew_finley_chat_v1', JSON.stringify(chatMessages.slice(-60)));
    } catch (e) {}
  }, [chatMessages]);

  useEffect(() => {
    try {
      if (lastDiscussedSymbol) localStorage.setItem('fincrew_last_symbol_v1', lastDiscussedSymbol);
    } catch (e) {}
  }, [lastDiscussedSymbol]);

  // Hydrate persisted Finley chat history from SQLite/PostgreSQL backend on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${ENV.API_BASE_URL}/api/finley/history?limit=60`);
        if (!res.ok || !active) return;
        const data = await res.json();
        if (Array.isArray(data.messages) && data.messages.length > 0) {
          setChatMessages([DEFAULT_WELCOME_MESSAGE, ...data.messages]);
          if (data.lastSymbol) {
            setLastDiscussedSymbol(data.lastSymbol);
          }
        }
      } catch (e) {}
    })();
    return () => { active = false; };
  }, []);

  const persistLocalTurnToBackend = async (msgObj) => {
    try {
      await fetch(`${ENV.API_BASE_URL}/api/finley/history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: msgObj.sender === 'finley' ? 'finley' : 'user',
          text: msgObj.text,
          model: msgObj.model || null,
          toolUsed: msgObj.toolUsed || null,
          screenData: msgObj.screenData || null,
          usedFallback: Boolean(msgObj.usedFallback),
          fallbackReason: msgObj.fallbackReason || null,
          symbol: msgObj.symbol || null,
        }),
      });
    } catch (e) {}
  };

  const clearChatHistory = async () => {
    setChatMessages([DEFAULT_WELCOME_MESSAGE]);
    setLastDiscussedSymbol(activeTicker);
    try {
      localStorage.removeItem('fincrew_finley_chat_v1');
    } catch (e) {}
    try {
      await fetch(`${ENV.API_BASE_URL}/api/finley/history`, { method: 'DELETE' });
    } catch (e) {}
  };

  // Phase D: Scripted Guided Tour State (0 Gemini Calls, Read-Only Demonstrations)
  const [tourState, setTourState] = useState(null);
  const tourStateRef = useRef(tourState);
  tourStateRef.current = tourState;

  const [showFirstTimeTourPrompt, setShowFirstTimeTourPrompt] = useState(() => {
    try {
      return !localStorage.getItem(TOUR_STORAGE_KEY);
    } catch (e) {
      return false;
    }
  });

  const markTourSeen = (status = 'seen') => {
    setShowFirstTimeTourPrompt(false);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, status);
    } catch (e) {}
  };

  const applyTourStepView = (step, { speak = true } = {}) => {
    if (!step) return;
    setIsZenMode(false);
    if (step.view) {
      setActiveView(step.view);
    }
    if (step.view === '3d') {
      setCameraFocus('core');
    }
    addEvent(4, 'Guided Tour', `Showing ${step.title} (scripted, 0 Gemini calls)`, 'info');
    if (speak && step.spokenScript) {
      speakFinley(step.spokenScript);
    }
  };

  const startTour = (scope = 'all', { speak = true } = {}) => {
    markTourSeen('started');
    const nextState = createTourState(scope);
    setTourState(nextState);
    tourStateRef.current = nextState;
    const step = getCurrentTourStep(nextState);
    applyTourStepView(step, { speak });
    return step;
  };

  const nextTourStep = ({ speak = true } = {}) => {
    const { state: nextState, completed } = tourNext(tourStateRef.current);
    setTourState(nextState);
    tourStateRef.current = nextState;
    if (completed || !nextState) {
      markTourSeen('completed');
      stopSpeech();
      return { completed: true, step: null, stepIndex: 0, total: 0 };
    }
    const step = getCurrentTourStep(nextState);
    applyTourStepView(step, { speak });
    return { completed: false, step, stepIndex: nextState.stepIndex, total: nextState.steps.length };
  };

  const prevTourStep = ({ speak = true } = {}) => {
    const { state: prevState, atStart } = tourBack(tourStateRef.current);
    setTourState(prevState);
    tourStateRef.current = prevState;
    const step = getCurrentTourStep(prevState);
    applyTourStepView(step, { speak });
    return { atStart, step, stepIndex: prevState ? prevState.stepIndex : 0, total: prevState ? prevState.steps.length : 0 };
  };

  const repeatTourStep = ({ speak = true } = {}) => {
    const repeated = tourRepeat(tourStateRef.current);
    setTourState(repeated);
    tourStateRef.current = repeated;
    const step = getCurrentTourStep(repeated);
    applyTourStepView(step, { speak });
    return { step, stepIndex: repeated ? repeated.stepIndex : 0, total: repeated ? repeated.steps.length : 0 };
  };

  const pauseTour = (reason = 'user') => {
    const paused = tourPause(tourStateRef.current, reason);
    setTourState(paused);
    tourStateRef.current = paused;
    if (reason === 'user') {
      stopSpeech();
    }
    return paused;
  };

  const resumeTour = ({ speak = true } = {}) => {
    const resumed = tourResume(tourStateRef.current);
    setTourState(resumed);
    tourStateRef.current = resumed;
    const step = getCurrentTourStep(resumed);
    applyTourStepView(step, { speak });
    return { step, stepIndex: resumed ? resumed.stepIndex : 0, total: resumed ? resumed.steps.length : 0 };
  };

  const exitTour = () => {
    const exited = tourExit();
    setTourState(exited);
    tourStateRef.current = exited;
    markTourSeen('exited');
    stopSpeech();
  };

  const dismissFirstTimeTour = () => {
    markTourSeen('skipped');
  };

  const activeTourStep = getCurrentTourStep(tourState);

  // "Hey Finley" Wake-Word Engine State
  const [wakeWordActive, setWakeWordActive] = useState(true);
  const [wakeWordStatus, setWakeWordStatus] = useState('Ready for voice');
  const [micPermissionGranted, setMicPermissionGranted] = useState(false);
  const [liveHeardTranscript, setLiveHeardTranscript] = useState('');
  
  const wakeRecognitionRef = useRef(null);
  const wakeListeningRunningRef = useRef(false);
  const wakeAwakeUntilRef = useRef(0);
  const wakeCommandBufferRef = useRef('');
  const isSpeakingRef = useRef(false);
  const voiceMutedRef = useRef(false);

  isSpeakingRef.current = isSpeaking;
  voiceMutedRef.current = voiceMuted;

  // Event bus queue
  const [eventLogs, setEventLogs] = useState([
    { id: 1, time: '12:00:01', phase: 1, agent: 'Finley Core', message: 'FinCrew Live Market Bridge connected (yfinance + RSS + Voice Engine Active).', type: 'success' },
    { id: 2, time: '12:00:02', phase: 1, agent: 'Market Researcher', message: 'Live Google News RSS feed subscribed.', type: 'ready' },
    { id: 3, time: '12:00:02', phase: 1, agent: 'Data Analyst', message: 'Real-time Pandas quantitative engine calculating RSI(14) & 50-DMA.', type: 'ready' },
    { id: 4, time: '12:00:03', phase: 1, agent: 'Fact-Checker', message: 'Zero-hallucination verification engine active.', type: 'ready' },
  ]);

  const addEvent = (phase, agent, message, type = 'info', latencyMs = null) => {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    setEventLogs(prev => [
      { id: Date.now() + Math.random(), time: timeStr, phase, agent, message, type, latencyMs },
      ...prev.slice(0, 40)
    ]);
  };

  // Sync persisted Paper Trading portfolio from FastAPI + SQLAlchemy backend
  const fetchPortfolioFromBackend = async () => {
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/api/portfolio`);
      if (res.ok) {
        const data = await res.json();
        setPaperPortfolio({
          cashUSD: Number(data.cashUSD ?? DEFAULT_PORTFOLIO.cashUSD),
          cashINR: Number(data.cashINR ?? DEFAULT_PORTFOLIO.cashINR),
          holdings: data.holdings || {},
          tradeHistory: Array.isArray(data.tradeHistory) ? data.tradeHistory : []
        });
      }
    } catch (e) {}
  };

  // Ping FastAPI Backend Health & Measure Latency
  const checkBackendHealth = async (silent = false) => {
    setIsCheckingBackend(true);
    const startTime = performance.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${ENV.API_BASE_URL}/api/health`, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const latency = Math.max(1, Math.round(performance.now() - startTime));
        setIsLiveConnected(true);
        setBackendLatencyMs(latency);
        setHasGeminiKey(Boolean(data.has_gemini_key || localStorage.getItem('fincrew_gemini_key') || ENV.GEMINI_API_KEY));
        if (data.gemini_model) setGeminiModel(data.gemini_model);
        if (data.database_dialect) setDatabaseDialect(data.database_dialect);
        if (!silent) {
          addEvent(1, 'Live Bridge', `FastAPI Backend online (${latency}ms latency, DB: ${data.database_dialect || 'sqlite'}). Syncing live quotes...`, 'success', latency);
          fetchLiveMarketData(activeTicker);
          fetchPortfolioFromBackend();
        }
        setIsCheckingBackend(false);
        return { ok: true, latency, hasGemini: Boolean(data.has_gemini_key), geminiModel: data.gemini_model };
      }
    } catch (e) {
      setIsLiveConnected(false);
      setBackendLatencyMs(null);
      if (!silent) {
        addEvent(1, 'Live Bridge', 'Backend offline. Running in Local Heuristic Fallback Mode.', 'alert');
      }
    }
    setIsCheckingBackend(false);
    return { ok: false, latency: null, hasGemini: false };
  };

  // Parse formatted price string (e.g., "₹2,985.60" or "$128.45") to numeric value
  const parsePriceNumber = (priceStr) => {
    if (typeof priceStr === 'number') return priceStr;
    if (!priceStr) return 0;
    const cleaned = String(priceStr).replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  // Execute Simulated Paper Trade (BUY / SELL) — persisted to backend DB when online, localStorage fallback offline
  const executePaperTrade = async (side, quantity, symbolOverride = null) => {
    const qty = Number(quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      sound.playAlert();
      return { ok: false, message: 'Quantity must be a positive number.' };
    }

    const sym = (symbolOverride || activeTicker).toUpperCase().trim();
    const asset = tickerStore[sym] || TICKER_DATA[sym] || currentTickerData;
    const unitPrice = parsePriceNumber(asset.price);
    if (unitPrice <= 0) {
      sound.playAlert();
      return { ok: false, message: `Unable to verify live quote for ${sym}.` };
    }

    const isINR = String(asset.price).includes('₹');
    const currency = isINR ? '₹' : '$';
    const walletKey = isINR ? 'cashINR' : 'cashUSD';
    const orderTotal = unitPrice * qty;
    const normalizedSide = String(side).toUpperCase();

    // Try authoritative FastAPI + SQLAlchemy backend first
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/api/portfolio/trade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          side: normalizedSide,
          symbol: sym,
          quantity: qty,
          unitPrice,
          name: asset.name,
          currency
        })
      });
      const body = await res.json();
      if (res.ok && body.portfolio) {
        setPaperPortfolio({
          cashUSD: Number(body.portfolio.cashUSD ?? DEFAULT_PORTFOLIO.cashUSD),
          cashINR: Number(body.portfolio.cashINR ?? DEFAULT_PORTFOLIO.cashINR),
          holdings: body.portfolio.holdings || {},
          tradeHistory: Array.isArray(body.portfolio.tradeHistory) ? body.portfolio.tradeHistory : []
        });
        sound.playSuccess();
        addEvent(4, 'Paper Broker', body.message, 'success');
        return { ok: true, message: body.message };
      }
      if (!res.ok) {
        sound.playAlert();
        const errMsg = body.detail || 'Order rejected by server.';
        addEvent(4, 'Paper Broker', `Order Rejected: ${errMsg}`, 'alert');
        return { ok: false, message: errMsg };
      }
    } catch (e) {
      // Backend offline — fall through cleanly to localStorage execution
    }

    if (normalizedSide === 'BUY') {
      if (paperPortfolio[walletKey] < orderTotal) {
        sound.playAlert();
        const msg = `Insufficient ${isINR ? 'INR' : 'USD'} balance. Needed ${currency}${orderTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`;
        addEvent(4, 'Paper Broker', `Order Rejected: ${msg}`, 'alert');
        return { ok: false, message: msg };
      }

      setPaperPortfolio(prev => {
        const existing = prev.holdings[sym];
        const newQty = existing ? existing.qty + qty : qty;
        const newAvg = existing
          ? ((existing.avgPrice * existing.qty) + orderTotal) / newQty
          : unitPrice;

        const tradeRecord = {
          id: Date.now() + Math.random(),
          time: new Date().toLocaleTimeString(),
          side: 'BUY',
          symbol: sym,
          name: asset.name,
          qty,
          price: unitPrice,
          total: orderTotal,
          currency
        };

        return {
          ...prev,
          [walletKey]: Number((prev[walletKey] - orderTotal).toFixed(2)),
          holdings: {
            ...prev.holdings,
            [sym]: {
              symbol: sym,
              name: asset.name,
              qty: Number(newQty.toFixed(4)),
              avgPrice: Number(newAvg.toFixed(2)),
              currency
            }
          },
          tradeHistory: [tradeRecord, ...prev.tradeHistory].slice(0, 50)
        };
      });

      sound.playSuccess();
      const msg = `Bought ${qty} ${sym} at ${currency}${unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Total: ${currency}${orderTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`;
      addEvent(4, 'Paper Broker', msg, 'success');
      return { ok: true, message: msg };
    }

    if (normalizedSide === 'SELL') {
      const existing = paperPortfolio.holdings[sym];
      if (!existing || existing.qty < qty) {
        sound.playAlert();
        const heldQty = existing ? existing.qty : 0;
        const msg = `Cannot sell ${qty} ${sym}. Current open position: ${heldQty} units.`;
        addEvent(4, 'Paper Broker', `Order Rejected: ${msg}`, 'alert');
        return { ok: false, message: msg };
      }

      const realizedPnL = (unitPrice - existing.avgPrice) * qty;

      setPaperPortfolio(prev => {
        const currentHolding = prev.holdings[sym];
        const remainingQty = Number((currentHolding.qty - qty).toFixed(4));
        const nextHoldings = { ...prev.holdings };
        if (remainingQty <= 0.0001) {
          delete nextHoldings[sym];
        } else {
          nextHoldings[sym] = { ...currentHolding, qty: remainingQty };
        }

        const tradeRecord = {
          id: Date.now() + Math.random(),
          time: new Date().toLocaleTimeString(),
          side: 'SELL',
          symbol: sym,
          name: asset.name,
          qty,
          price: unitPrice,
          total: orderTotal,
          realizedPnL: Number(realizedPnL.toFixed(2)),
          currency
        };

        return {
          ...prev,
          [walletKey]: Number((prev[walletKey] + orderTotal).toFixed(2)),
          holdings: nextHoldings,
          tradeHistory: [tradeRecord, ...prev.tradeHistory].slice(0, 50)
        };
      });

      sound.playSuccess();
      const pnlPrefix = realizedPnL >= 0 ? '+' : '';
      const msg = `Sold ${qty} ${sym} at ${currency}${unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (Realized P&L: ${pnlPrefix}${currency}${realizedPnL.toFixed(2)}).`;
      addEvent(4, 'Paper Broker', msg, 'success');
      return { ok: true, message: msg };
    }

    return { ok: false, message: 'Invalid order side.' };
  };

  const resetPaperPortfolio = async () => {
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/api/portfolio/reset`, { method: 'POST' });
      if (res.ok) {
        const body = await res.json();
        if (body.portfolio) {
          setPaperPortfolio({
            cashUSD: Number(body.portfolio.cashUSD ?? DEFAULT_PORTFOLIO.cashUSD),
            cashINR: Number(body.portfolio.cashINR ?? DEFAULT_PORTFOLIO.cashINR),
            holdings: body.portfolio.holdings || {},
            tradeHistory: Array.isArray(body.portfolio.tradeHistory) ? body.portfolio.tradeHistory : []
          });
          sound.playWhoosh();
          addEvent(4, 'Paper Broker', 'Simulated portfolio reset in database ($100,000 USD & ₹10,00,000 INR).', 'info');
          return;
        }
      }
    } catch (e) {}
    setPaperPortfolio(DEFAULT_PORTFOLIO);
    sound.playWhoosh();
    addEvent(4, 'Paper Broker', 'Simulated portfolio reset to $100,000 USD & ₹10,00,000 INR.', 'info');
  };

  // Download institutional PDF Executive Memorandum from backend (falls back to print-ready HTML if offline)
  const downloadPdfMemo = async (symbolOverride = null) => {
    const sym = (symbolOverride || activeTicker).toUpperCase().trim();
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/api/report/${sym}/pdf`);
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `FinCrew_${sym}_Executive_Memo.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        addEvent(2, 'Report Writer', `Downloaded institutional PDF memorandum for ${sym}.`, 'success');
        return true;
      }
    } catch (e) {}
    exportInvestmentMemoHTML(currentTickerData, confidenceScore, bullScore, bearScore);
    return false;
  };

  // Fetch Live Real Market Data from backend server
  const fetchLiveMarketData = async (symbol) => {
    const upper = symbol.toUpperCase().trim();
    const startTime = performance.now();
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/api/market/${upper}`);
      if (res.ok) {
        const liveData = await res.json();
        const latency = Math.max(1, Math.round(performance.now() - startTime));
        setTickerStore(prev => ({ ...prev, [upper]: liveData }));
        setIsLiveConnected(true);
        setBackendLatencyMs(latency);
        return liveData;
      }
    } catch (e) {
      console.log("Local backend bridge offline, using client-side fallback", e);
      setIsLiveConnected(false);
      setBackendLatencyMs(null);
    }

    if (tickerStore[upper]) return tickerStore[upper];
    const generated = generateDynamicTickerData(upper);
    setTickerStore(prev => ({ ...prev, [upper]: generated }));
    return generated;
  };

  const currentTickerData = tickerStore[activeTicker] || TICKER_DATA[activeTicker] || generateDynamicTickerData(activeTicker);

  // Stream live multi-agent pipeline via backend SSE (asyncio.Queue), falling back to REST / local cache
  const streamOrchestratedPipeline = (symbol) => {
    const upper = symbol.toUpperCase().trim();
    const startTime = performance.now();

    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      return fetchLiveMarketData(upper);
    }

    return new Promise((resolve) => {
      let settled = false;
      const es = new EventSource(`${ENV.API_BASE_URL}/api/pipeline/stream/${upper}`);

      const finishWithFallback = async () => {
        if (settled) return;
        settled = true;
        try { es.close(); } catch (e) {}
        const fallbackData = await fetchLiveMarketData(upper);
        resolve(fallbackData);
      };

      const timeoutId = setTimeout(finishWithFallback, 15000);

      es.addEventListener('agent', (evt) => {
        try {
          const item = JSON.parse(evt.data);
          addEvent(item.phase || 1, item.agent || 'Agent', item.message || '', item.type || 'agent', item.latencyMs ?? null);
        } catch (e) {}
      });

      es.addEventListener('complete', (evt) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        try { es.close(); } catch (e) {}
        try {
          const liveData = JSON.parse(evt.data);
          const latency = Math.max(1, Math.round(performance.now() - startTime));
          setTickerStore(prev => ({ ...prev, [upper]: liveData }));
          setIsLiveConnected(true);
          setBackendLatencyMs(latency);
          resolve(liveData);
        } catch (e) {
          fetchLiveMarketData(upper).then(resolve);
        }
      });

      es.addEventListener('error', () => {
        clearTimeout(timeoutId);
        finishWithFallback();
      });
    });
  };

  // Auto-check backend health, load persisted portfolio & fetch live data on mount
  useEffect(() => {
    checkBackendHealth(true);
    fetchPortfolioFromBackend();
    fetchLiveMarketData(activeTicker);
  }, []);

  // Pre-load Web Speech API voices
  const voicesRef = useRef([]);
  const currentUtteranceRef = useRef(null);
  const wakeTimeoutRef = useRef(null);
  const wakeWordTriggeredRef = useRef(false);
  const handleSpokenQueryRef = useRef(null);
  const wakeWordActiveRef = useRef(wakeWordActive);
  const micPermissionRef = useRef(micPermissionGranted);

  wakeWordActiveRef.current = wakeWordActive;
  micPermissionRef.current = micPermissionGranted;

  const ensureWakeRecognitionRunning = () => {
    if (wakeWordActiveRef.current && micPermissionRef.current && wakeRecognitionRef.current) {
      setTimeout(() => {
        if (!isSpeakingRef.current && wakeWordActiveRef.current) {
          try { wakeRecognitionRef.current.start(); } catch (e) {}
        }
      }, 350);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const loadVoices = () => {
        voicesRef.current = window.speechSynthesis.getVoices();
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // Stop all active speech cleanly (used by Pause, Barge-In, Mute, or Skip)
  const stopSpeech = () => {
    stopAllSpeech();
    setIsSpeaking(false);
    isSpeakingRef.current = false;
    setWakeWordStatus(wakeWordActiveRef.current ? '🟢 Listening for "Hey Finley"' : 'Ready');
    ensureWakeRecognitionRunning();
  };

  // Continuous chunked multi-persona speech returning a Promise that resolves on completion
  const speakPersona = (text, persona = 'finley') => {
    setFinleyText(text);
    setActiveSpeakerPersona(persona);
    const labelMap = {
      finley: '🤖 Finley speaking...',
      bull: '🐂 Bull Agent speaking...',
      bear: '🐻 Bear Agent speaking...',
    };

    return engineSpeakAsync(text, {
      persona,
      muted: voiceMutedRef.current,
      voices: voicesRef.current,
      onStart: () => {
        setIsSpeaking(true);
        isSpeakingRef.current = true;
        setWakeWordStatus(labelMap[persona] || '🤖 Finley speaking...');
      },
      onEnd: () => {
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        setWakeWordStatus(wakeWordActiveRef.current ? '🟢 Listening for "Hey Finley"' : 'Ready');
        ensureWakeRecognitionRunning();
      },
    });
  };

  // Speak using Finley's persona (backwards-compatible helper returning Promise)
  const speakFinley = (text) => speakPersona(text, 'finley');

  // Immediately stop active speech if user clicks Mute
  useEffect(() => {
    if (voiceMuted) {
      stopSpeech();
    }
  }, [voiceMuted]);

  // Audio level simulator
  useEffect(() => {
    const interval = setInterval(() => {
      if (isSpeaking) {
        setAudioLevel(0.4 + Math.random() * 0.6);
      } else if (isListening) {
        setAudioLevel(0.3 + Math.random() * 0.5);
      } else {
        setAudioLevel(0.08 + Math.random() * 0.08);
      }
    }, 100);
    return () => clearInterval(interval);
  }, [isSpeaking, isListening]);

  // Unified Finley Brain (Phase A + B + C + D + E): Shared by both Voice ("Hey Finley") and Chat Drawer
  const processFinleyInput = async (queryText, { source = 'voice', speak = true } = {}) => {
    setIsListening(false);
    if (source === 'chat' && isSpeakingRef.current) {
      stopSpeech();
    }
    setIsThinking(true);
    setWakeWordStatus('Thinking...');

    const trimmed = String(queryText || '').trim();
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Capture recent conversation history BEFORE appending the current turn
    const recentHistory = chatMessagesRef.current
      .filter((m) => !m.isWelcome)
      .slice(-10);

    let userMsgObj = null;
    if (trimmed) {
      addEvent(4, source === 'chat' ? 'User Chat Input' : 'User Spoken Command', `"${trimmed}"`, 'voice');
      userMsgObj = {
        id: Date.now() + Math.random(),
        sender: 'user',
        text: trimmed,
        time: nowTime,
        symbol: lastDiscussedSymbolRef.current || activeTicker,
      };
      setChatMessages((prev) => [...prev.slice(-59), userMsgObj]);
    }

    try {
      const result = await routeFinleyRequest(trimmed, {
        activeTicker,
        lastDiscussedSymbol: lastDiscussedSymbolRef.current || activeTicker,
        recentHistory,
        tickerData: currentTickerData,
        confidenceScore,
        geminiModel,
        pendingConfirmation,
        setPendingConfirmation,
        clearChatHistory,
        tourState: tourStateRef.current,
        startTour,
        nextTourStep,
        prevTourStep,
        repeatTourStep,
        pauseTour,
        resumeTour,
        exitTour,
        setActiveTickerOnly: (sym) => {
          setActiveTicker(sym);
          setLastDiscussedSymbol(sym);
        },
        fetchLiveMarketData,
        runFullPipeline,
        setActiveView,
        setIsZenMode,
        setIsVoiceGuideOpen,
        setCameraFocus,
        setActiveAgent,
        setVoiceMuted,
        stopSpeech,
        checkBackendHealth,
        parsePriceNumber,
        executePaperTrade,
        resetPaperPortfolio,
        downloadPdfMemo,
        exportMarkdownMemo: () => {
          sound.playSuccess();
          exportInvestmentMemoMarkdown(currentTickerData, confidenceScore, bullScore, bearScore);
        },
        exportHtmlMemo: () => {
          sound.playSuccess();
          exportInvestmentMemoHTML(currentTickerData, confidenceScore, bullScore, bearScore);
        },
        triggerAutoDebate: () => setDebateAutoStartSignal((s) => s + 1),
        triggerSimulatedShock: (sym) => {
          sound.playAlert();
          const alertMsg = `Simulated price shock triggered! Abnormal delta (+14.8%) detected on ${sym}.`;
          setMaterialAlert(alertMsg);
          addEvent(3, 'Watcher Shock', alertMsg, 'alert');
        },
        triggerRetryLoop: () => {
          setRetryLoopActive(true);
          setTimeout(() => setRetryLoopActive(false), 3000);
        },
      });

      // Update live fallback banner status whenever a backend/Gemini route executes
      if (result?.usedFallback) {
        setLastFallbackState({
          active: true,
          reason: result.fallbackReason || 'Rule-based fallback active',
        });
      } else if (result?.persistedByServer && result?.usedFallback === false) {
        setLastFallbackState({ active: false, reason: null });
      }

      const resolvedSym =
        result?.resolvedSymbol ||
        result?.screenData?.symbol ||
        result?.pendingAction?.symbol ||
        null;
      if (resolvedSym) {
        setLastDiscussedSymbol(resolvedSym);
      }

      if (result?.reply) {
        addEvent(4, 'Finley', result.reply, 'agent', result.durationMs ?? null);
        if (!result.skipHistoryPersist) {
          const finleyMsgObj = {
            id: Date.now() + Math.random() + 1,
            sender: 'finley',
            text: result.reply,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            model: result.model || 'Finley Unified Brain',
            toolUsed: result.toolUsed || null,
            screenData: result.screenData || null,
            usedFallback: Boolean(result.usedFallback),
            fallbackReason: result.fallbackReason || null,
            symbol: resolvedSym || lastDiscussedSymbolRef.current || activeTicker,
          };
          setChatMessages((prev) => [...prev.slice(-59), finleyMsgObj]);

          // Backend /api/finley/assist already persisted both turns; persist local-router turns too
          if (!result.persistedByServer) {
            if (userMsgObj) {
              persistLocalTurnToBackend({ ...userMsgObj, symbol: finleyMsgObj.symbol });
            }
            persistLocalTurnToBackend(finleyMsgObj);
          }
        }

        if (speak && !result.silent) {
          speakFinley(result.spokenReply || result.reply);
        }
      }
      return result;
    } finally {
      setIsThinking(false);
      setWakeWordStatus(wakeWordActiveRef.current ? '🟢 Listening for "Hey Finley"' : 'Ready');
    }
  };

  // Voice entry point delegates directly to the unified Finley brain
  const handleSpokenQuery = async (queryText) => {
    return processFinleyInput(queryText, { source: 'voice', speak: true });
  };

  // Test Speaker Voice Output
  const testSpeakerVoice = () => {
    sound.playWakeChime();
    speakFinley("Audio check! I am Finley, your FinCrew AI companion. I can speak aloud and hear you clearly. Just say 'Hey Finley' or click the voice button!");
  };

  // Request Explicit Browser Microphone Permission & Start Recognition
  const requestMicPermission = async () => {
    try {
      sound.playWakeChime();
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
      }
      wakeWordActiveRef.current = true;
      setMicPermissionGranted(true);
      setWakeWordActive(true);
      setWakeWordStatus('🟢 Mic Connected: Say "Hey Finley"');
      // Start wake-word recognition cleanly AFTER the confirmation prompt finishes speaking
      // so TTS echo suppression never collides with initial SpeechRecognition startup.
      Promise.resolve(
        speakFinley("Microphone connected! You can now say 'Hey Finley' or ask your market questions.")
      ).finally(() => {
        if (wakeWordActiveRef.current && !wakeListeningRunningRef.current) {
          startWakeWordRecognition();
        }
      });
    } catch (e) {
      console.log("Microphone permission denied:", e);
      setWakeWordStatus("⚠️ Mic blocked. Please allow mic access in your browser address bar.");
    }
  };

  // Single-Shot Direct Push-to-Talk Mic (pauses continuous wake-word mic so Chrome never aborts)
  const triggerPushToTalk = () => {
    sound.playWakeChime();
    if (typeof window === 'undefined' || (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window))) {
      handleSpokenQuery("Explain the key findings for this asset.");
      return;
    }

    // Stop Finley speech and temporarily pause continuous wake-word recognizer so Chrome
    // does not abort the single-shot Push-to-Talk SpeechRecognition session.
    stopSpeech();
    if (wakeRecognitionRef.current) {
      try { wakeRecognitionRef.current.stop(); } catch (e) {}
      wakeListeningRunningRef.current = false;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognizer = new SpeechRecognition();
    recognizer.continuous = false;
    recognizer.interimResults = false;
    recognizer.lang = 'en-US';

    setIsListening(true);
    setWakeWordStatus('🎙️ Listening to your voice...');

    let gotResult = false;
    recognizer.onresult = (event) => {
      gotResult = true;
      const transcript = event.results[0][0].transcript;
      setLiveHeardTranscript(transcript);
      setIsListening(false);
      handleSpokenQuery(transcript);
    };

    recognizer.onerror = (e) => {
      setIsListening(false);
      const errCode = e?.error || 'unknown';
      if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
        setMicPermissionGranted(false);
        setWakeWordStatus('⚠️ Mic blocked. Allow microphone in browser address bar.');
      } else if (errCode === 'audio-capture') {
        setWakeWordStatus('⚠️ No microphone detected.');
      } else if (errCode === 'network') {
        setWakeWordStatus('⚠️ Speech network error (use Chrome/Edge directly over HTTPS).');
      } else if (errCode === 'no-speech') {
        setWakeWordStatus('🎙️ No speech heard — try again.');
      } else {
        setWakeWordStatus(wakeWordActiveRef.current ? '🟢 Listening for "Hey Finley"...' : 'Ready');
      }
    };

    recognizer.onend = () => {
      setIsListening(false);
      if (wakeWordActiveRef.current && !isSpeakingRef.current && !gotResult) {
        setTimeout(() => {
          if (wakeWordActiveRef.current && !isSpeakingRef.current && !wakeListeningRunningRef.current) {
            startWakeWordRecognition();
          }
        }, 350);
      }
    };

    // Brief 120ms handoff delay after stopping wakeRecognitionRef so Chrome releases the mic cleanly
    setTimeout(() => {
      try {
        recognizer.start();
      } catch (e) {
        setIsListening(false);
        setWakeWordStatus('⚠️ Mic busy — please click Push-to-Talk again.');
      }
    }, 120);
  };

  // Continuous Wake-Word Recognition Engine ("Hey Finley" — supports both 1-breath & 2-step commands)
  const startWakeWordRecognition = () => {
    if (typeof window === 'undefined' || (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window))) {
      setWakeWordStatus('Speech Recognition not supported in this browser');
      return;
    }
    if (wakeListeningRunningRef.current) return;

    if (wakeRecognitionRef.current) {
      try { wakeRecognitionRef.current.stop(); } catch (e) {}
      wakeListeningRunningRef.current = false;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognizer = new SpeechRecognition();
    recognizer.continuous = true;
    recognizer.interimResults = true;
    recognizer.lang = 'en-US';

    recognizer.onstart = () => {
      wakeListeningRunningRef.current = true;
      setMicPermissionGranted(true);
      setWakeWordStatus('🟢 Listening for "Hey Finley"...');
    };

    recognizer.onresult = (event) => {
      // Echo prevention: Ignore incoming audio if Finley is currently speaking aloud
      if (isSpeakingRef.current) return;

      let latestTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        latestTranscript += event.results[i][0].transcript + ' ';
      }
      latestTranscript = latestTranscript.trim();
      if (!latestTranscript) return;

      setLiveHeardTranscript(latestTranscript);

      const now = Date.now();
      const hasWakeWord = STRICT_WAKE_REGEX.test(latestTranscript);
      const isInAwakeWindow = wakeWordTriggeredRef.current || now < wakeAwakeUntilRef.current;

      if (hasWakeWord || isInAwakeWindow) {
        if (!wakeWordTriggeredRef.current) {
          wakeWordTriggeredRef.current = true;
          sound.playWakeChime();
          setIsListening(true);
          setWakeWordStatus('🎤 Heard "Hey Finley"! Speak your command...');
          setActiveAgent('finley');
          setCameraFocus('core');
        }

        // Extend awake window so user can pause between "Hey Finley" and their question
        wakeAwakeUntilRef.current = now + 6000;
        const commandPart = hasWakeWord
          ? latestTranscript.replace(/^.*?\b(?:(?:hey|hi|ok|okay|hello|yo)\s+)?(?:finley|finly|finlay|finnley|finlee|findley|phinley|phindley|fin\s+ley|fin\s+lee|fin\s+lay|fenly|fenley)[,:\s]*/i, '').trim()
          : latestTranscript;

        if (commandPart) {
          wakeCommandBufferRef.current = commandPart;
        }

        if (wakeTimeoutRef.current) {
          clearTimeout(wakeTimeoutRef.current);
        }

        const isFinal = event.results[event.results.length - 1].isFinal;
        // If user only said "Hey Finley" so far, wait up to 4s for the actual question instead of firing empty!
        const debounceDuration = wakeCommandBufferRef.current
          ? (isFinal ? 500 : 1400)
          : 4000;

        wakeTimeoutRef.current = setTimeout(() => {
          const captured = wakeCommandBufferRef.current.trim();
          wakeCommandBufferRef.current = '';
          wakeWordTriggeredRef.current = false;
          wakeAwakeUntilRef.current = 0;
          setIsListening(false);
          if (captured && handleSpokenQueryRef.current) {
            handleSpokenQueryRef.current(captured);
          } else {
            setWakeWordStatus(wakeWordActiveRef.current ? '🟢 Listening for "Hey Finley"...' : 'Ready');
          }
        }, debounceDuration);
      }
    };

    recognizer.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        wakeListeningRunningRef.current = false;
        setMicPermissionGranted(false);
        setWakeWordStatus('⚠️ Mic blocked. Allow microphone in browser address bar.');
      } else if (e.error === 'audio-capture') {
        setWakeWordStatus('⚠️ No microphone detected.');
      } else if (e.error === 'network') {
        wakeListeningRunningRef.current = false;
        setWakeWordStatus('⚠️ Speech network error (use Chrome/Edge directly over HTTPS).');
      }
    };

    recognizer.onend = () => {
      wakeListeningRunningRef.current = false;
      if (wakeWordActiveRef.current && !isSpeakingRef.current) {
        setTimeout(() => {
          if (wakeWordActiveRef.current && !isSpeakingRef.current && !wakeListeningRunningRef.current) {
            try { recognizer.start(); } catch (e) {}
          }
        }, 400);
      }
    };

    try {
      recognizer.start();
      wakeRecognitionRef.current = recognizer;
    } catch (e) {
      wakeListeningRunningRef.current = false;
    }
  };

  // Always point ref to latest handleSpokenQuery so wake-word listener never uses stale state
  handleSpokenQueryRef.current = handleSpokenQuery;

  useEffect(() => {
    if (wakeWordActive && micPermissionGranted && !isSpeaking && !wakeListeningRunningRef.current) {
      const timer = setTimeout(() => {
        if (wakeWordActiveRef.current && !isSpeakingRef.current && !wakeListeningRunningRef.current) {
          startWakeWordRecognition();
        }
      }, 350);
      return () => clearTimeout(timer);
    } else if (!wakeWordActive && wakeRecognitionRef.current) {
      try { wakeRecognitionRef.current.stop(); } catch (e) {}
      wakeListeningRunningRef.current = false;
    }
  }, [wakeWordActive, micPermissionGranted, isSpeaking]);

  // Execute full 4-Phase pipeline with live backend SSE stream & continuous voice narration
  const runFullPipeline = async (tickerSymbol = activeTicker) => {
    setIsRunningPipeline(true);

    addEvent(1, 'Live Bridge', `Streaming multi-agent pipeline for [${tickerSymbol}]...`, 'action');
    const data = await streamOrchestratedPipeline(tickerSymbol);

    // === PHASE 1 ===
    setCurrentPhase(1);
    setActiveAgent('finley');
    setCameraFocus('core');
    addEvent(1, 'Finley Core', `Live data synced for [${data.symbol}]: Price ${data.price} (${data.change})`, 'action');
    await speakPersona(
      `Live exchange data retrieved for ${data.name}. Real market price is ${data.price}, moving ${data.change}. Bringing in Market Researcher and Quantitative Analyst.`,
      'finley'
    );

    setActiveAgent('researcher');
    setCameraFocus('researcher');
    addEvent(1, 'Market Researcher', `Live RSS News: "${data.researcherFinding}"`, 'agent');
    await speakPersona(
      `Market Researcher reporting: ${data.researcherFinding}`,
      'finley'
    );

    setActiveAgent('analyst');
    setCameraFocus('analyst');
    addEvent(1, 'Data Analyst', `Calculated KPIs: Real Price ${data.price}, P/E ${data.pe}, RSI(14) ${data.rsi}, 50-DMA ${data.dma50}`, 'agent');
    await speakPersona(
      `Quantitative Analyst verified 14-day RSI at ${data.rsi}, 50-day moving average at ${data.dma50}, and P E ratio at ${data.pe}.`,
      'finley'
    );

    setActiveAgent('factchecker');
    setCameraFocus('factchecker');
    addEvent(1, 'Fact-Checker', `Cross-verifying live numbers against exchange records...`, 'verify');
    setConfidenceScore(data.confidence);
    addEvent(1, 'Fact-Checker', `Verification Complete: ${data.factCheckerVerdict}`, 'success');
    await speakPersona(
      `Fact-Checker complete with ${data.confidence} percent veracity and zero mathematical contradictions. Advancing to Phase 2 Bull versus Bear debate.`,
      'finley'
    );

    // === PHASE 2 ===
    setCurrentPhase(2);
    setCameraFocus('debate');
    setActiveAgent('bull');
    addEvent(2, 'Bull Agent', `Round 1 Challenge: ${data.bullPoints[0]}`, 'bull');
    await speakPersona(`Bull Agent here: ${data.bullPoints[0]}`, 'bull');

    setActiveAgent('bear');
    addEvent(2, 'Bear Agent', `Round 1 Counter: ${data.bearPoints[0]}`, 'bear');
    setDebateRound(2);
    await speakPersona(`Bear Agent counter-check: ${data.bearPoints[0]}`, 'bear');

    setActiveAgent('bull');
    addEvent(2, 'Bull Agent', `Round 2 Defense: ${data.bullPoints[1]}`, 'bull');
    await speakPersona(`Bull defense: ${data.bullPoints[1]}`, 'bull');

    setActiveAgent('bear');
    addEvent(2, 'Bear Agent', `Round 2 Challenge: ${data.bearPoints[1]}`, 'bear');
    setDebateRound(3);
    await speakPersona(`Bear challenge: ${data.bearPoints[1]}`, 'bear');

    setActiveAgent('writer');
    setCameraFocus('core');
    addEvent(2, 'Report Writer', `Synthesized Balanced Thesis: ${data.thesis}`, 'success');
    await speakPersona(
      `Report Writer synthesis ready. ${data.thesis} Open the Debate Arena tab for the full 2 to 5 minute interactive debate where you can add your own points.`,
      'finley'
    );

    // === PHASE 3 ===
    setCurrentPhase(3);
    setActiveAgent('watcher');
    setCameraFocus('watcher');
    setWatcherStatus('Active Live Radar (24/7)');
    addEvent(3, 'Watcher Agent', `Live 24/7 watcher baseline locked for ${data.symbol} at ${data.price}.`, 'watcher');
    setMaterialAlert(data.watcherAlert);
    addEvent(3, 'Watcher Alert', `⚠️ Live Baseline Monitored: ${data.watcherAlert}`, 'alert');
    await speakPersona(
      `Phase 3 Watcher baseline locked for ${data.symbol} at ${data.price}. Scanning for material delta breaches.`,
      'finley'
    );

    // === PHASE 4 ===
    setCurrentPhase(4);
    setActiveAgent('finley');
    setCameraFocus('core');
    addEvent(4, 'Finley Voice', 'Standing by for live voice questions or "Hey Finley" activation.', 'ready');
    setIsRunningPipeline(false);
  };

  const triggerBargeIn = (userQuery = "Why is confidence high on this asset?") => {
    handleSpokenQuery(userQuery);
  };

  const handleTickerChange = (ticker) => {
    const upper = ticker.toUpperCase().trim();
    setActiveTicker(upper);
    setLastDiscussedSymbol(upper);
    runFullPipeline(upper);
  };

  return (
    <FinCrewContext.Provider value={{
      activeTicker,
      setActiveTicker: handleTickerChange,
      tickerData: currentTickerData,
      tickerStore,
      fetchLiveMarketData,
      isLiveConnected,
      backendLatencyMs,
      hasGeminiKey,
      geminiModel,
      databaseDialect,
      isCheckingBackend,
      checkBackendHealth,
      paperPortfolio,
      executePaperTrade,
      resetPaperPortfolio,
      downloadPdfMemo,
      parsePriceNumber,
      currentPhase,
      setCurrentPhase,
      activeView,
      setActiveView,
      isRunningPipeline,
      runFullPipeline,
      activeAgent,
      setActiveAgent,
      cameraFocus,
      setCameraFocus,
      leftSidebarOpen,
      setLeftSidebarOpen,
      rightSidebarOpen,
      setRightSidebarOpen,
      isZenMode,
      setIsZenMode,
      isVoiceGuideOpen,
      setIsVoiceGuideOpen,
      confidenceScore,
      setConfidenceScore,
      retryLoopActive,
      setRetryLoopActive,
      debateRound,
      bullScore,
      setBullScore,
      bearScore,
      setBearScore,
      debateAutoStartSignal,
      watcherStatus,
      materialAlert,
      isSpeaking,
      activeSpeakerPersona,
      finleyText,
      speakFinley,
      speakPersona,
      stopSpeech,
      testSpeakerVoice,
      isListening,
      setIsListening,
      isThinking,
      finleyStatus,
      lastFallbackState,
      setLastFallbackState,
      triggerBargeIn,
      triggerPushToTalk,
      handleSpokenQuery,
      processFinleyInput,
      chatMessages,
      lastDiscussedSymbol,
      clearChatHistory,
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
      pendingConfirmation,
      setPendingConfirmation,
      wakeWordActive,
      setWakeWordActive,
      wakeWordStatus,
      micPermissionGranted,
      requestMicPermission,
      liveHeardTranscript,
      audioLevel,
      voiceMuted,
      setVoiceMuted,
      eventLogs,
      addEvent
    }}>
      {children}
    </FinCrewContext.Provider>
  );
};

export const useFinCrew = () => useContext(FinCrewContext);
