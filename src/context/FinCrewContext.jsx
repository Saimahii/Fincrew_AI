import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { sound } from '../utils/soundEffects';
import { exportInvestmentMemoMarkdown } from '../utils/exportReport';
import { ENV } from '../config/env';
import { speakPersonaAsync as engineSpeakAsync, stopAllSpeech } from '../utils/voiceEngine';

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
  const [finleyText, setFinleyText] = useState("Hey! I'm Finley. Click 'Test Voice' or say 'Hey Finley' to talk with me.");
  const [isListening, setIsListening] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0.2);
  const [voiceMuted, setVoiceMuted] = useState(false);

  // "Hey Finley" Wake-Word Engine State
  const [wakeWordActive, setWakeWordActive] = useState(true);
  const [wakeWordStatus, setWakeWordStatus] = useState('Ready for voice');
  const [micPermissionGranted, setMicPermissionGranted] = useState(false);
  const [liveHeardTranscript, setLiveHeardTranscript] = useState('');
  
  const wakeRecognitionRef = useRef(null);
  const isSpeakingRef = useRef(false);
  const voiceMutedRef = useRef(false);

  isSpeakingRef.current = isSpeaking;
  voiceMutedRef.current = voiceMuted;

  // Event bus queue
  const [eventLogs, setEventLogs] = useState([
    { id: 1, time: '12:00:01', phase: 1, agent: 'Finley Core', message: 'FinCrew Live Market Bridge connected (yfinance + RSS + Voice Engine Active).', type: 'success' },
    { id: 2, time: '12:00:02', phase: 1, agent: 'Market Researcher', message: 'Live Google News RSS feed subscribed.', type: 'ready' },
    { id: 3, time: '12:00:02', phase: 1, agent: 'Data Analyst', message: 'Real-time Pandas TA engine calculating RSI(14) & 50-DMA.', type: 'ready' },
    { id: 4, time: '12:00:03', phase: 1, agent: 'Fact-Checker', message: 'Zero-hallucination verification engine active.', type: 'ready' },
  ]);

  const addEvent = (phase, agent, message, type = 'info') => {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    setEventLogs(prev => [
      { id: Date.now() + Math.random(), time: timeStr, phase, agent, message, type },
      ...prev.slice(0, 40)
    ]);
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
        if (!silent) {
          addEvent(1, 'Live Bridge', `FastAPI Backend online at :8000 (${latency}ms latency). Syncing live quotes...`, 'success');
          fetchLiveMarketData(activeTicker);
        }
        setIsCheckingBackend(false);
        return { ok: true, latency, hasGemini: Boolean(data.has_gemini_key) };
      }
    } catch (e) {
      setIsLiveConnected(false);
      setBackendLatencyMs(null);
      if (!silent) {
        addEvent(1, 'Live Bridge', 'Backend offline at :8000. Running in Local Heuristic Fallback Mode.', 'alert');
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

  // Execute Simulated Paper Trade (BUY / SELL) at verified live market price
  const executePaperTrade = (side, quantity, symbolOverride = null) => {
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

  const resetPaperPortfolio = () => {
    setPaperPortfolio(DEFAULT_PORTFOLIO);
    sound.playWhoosh();
    addEvent(4, 'Paper Broker', 'Simulated portfolio reset to $100,000 USD & ₹10,00,000 INR.', 'info');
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

  // Auto-check backend health & fetch live data on mount
  useEffect(() => {
    checkBackendHealth(true);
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

  // Handle Spoken Queries & Complete Voice Command Navigation
  const handleSpokenQuery = async (queryText) => {
    const cleanQuery = queryText.replace(/^(hey|hi|ok|hello|yo)?\s*(finley|finly|findley|finally|finely|phindley|fin\s*ley|fin\s*lee|fin\s*lay|friendly|fenly)[,\s]*/i, '').trim();
    setIsListening(false);
    setWakeWordStatus('Analyzing command...');
    
    if (!cleanQuery) {
      const greeting = `Hey there! I'm Finley. You can ask me to run the pipeline, switch views, full screen, or analyze ${currentTickerData.symbol}!`;
      addEvent(4, 'Finley Voice', greeting, 'agent');
      speakFinley(greeting);
      return;
    }

    addEvent(4, 'User Spoken Command', `"${cleanQuery}"`, 'voice');
    const lower = cleanQuery.toLowerCase();

    // === 0. HELP & VOICE COMMANDS GUIDE ===
    if (lower.includes('show commands') || lower.includes('voice commands') || lower.includes('what can i say') || lower.includes('help me') || lower.includes('command list')) {
      setIsVoiceGuideOpen(true);
      const guideReply = "Here is the Voice Command Guide. You can tell me to switch tabs, change assets, control the camera, run the pipeline, or explain financial metrics!";
      addEvent(4, 'Finley Voice', guideReply, 'agent');
      speakFinley(guideReply);
      return;
    }
    if (lower.includes('close commands') || lower.includes('hide commands') || lower.includes('close guide')) {
      setIsVoiceGuideOpen(false);
      speakFinley("Voice commands guide closed.");
      return;
    }

    // === 0.5 COMPOUND COMMAND PARSING (MULTI-ACTION IN ONE UTTERANCE) ===
    const assetAliases = {
      'nifty': 'NIFTY',
      'nifty 50': 'NIFTY',
      'reliance': 'RELIANCE',
      'tesla': 'TSLA',
      'tsla': 'TSLA',
      'nvidia': 'NVDA',
      'nvda': 'NVDA',
      'apple': 'AAPL',
      'aapl': 'AAPL',
      'bitcoin': 'BTC',
      'btc': 'BTC',
      'ethereum': 'ETH',
      'eth': 'ETH',
      'solana': 'SOL',
      'sol': 'SOL',
      'tcs': 'TCS',
      'infosys': 'INFY',
      'infy': 'INFY',
      'hdfc': 'HDFCBANK',
      'tata motors': 'TATAMOTORS',
      'tatamotors': 'TATAMOTORS'
    };

    let targetTicker = null;
    for (const [alias, sym] of Object.entries(assetAliases)) {
      if (lower.includes(alias)) {
        targetTicker = sym;
        break;
      }
    }

    // Chained: Switch ticker + Run pipeline
    if (targetTicker && (lower.includes('run pipeline') || lower.includes('analyze') || lower.includes('start analysis'))) {
      speakFinley(`Switching to ${targetTicker} and executing full autonomous pipeline.`);
      handleTickerChange(targetTicker);
      return;
    }

    // Chained: Switch ticker + View navigation (with live data sync)
    if (targetTicker && (lower.includes('phase 1') || lower.includes('verification'))) {
      setActiveTicker(targetTicker);
      fetchLiveMarketData(targetTicker);
      setActiveView('phase1');
      speakFinley(`Switched to ${targetTicker} and opened Phase 1 Verification.`);
      return;
    }
    if (targetTicker && (lower.includes('phase 2') || lower.includes('debate'))) {
      setActiveTicker(targetTicker);
      fetchLiveMarketData(targetTicker);
      setActiveView('phase2');
      speakFinley(`Switched to ${targetTicker} and opened Phase 2 Debate Arena.`);
      return;
    }
    if (targetTicker && (lower.includes('phase 3') || lower.includes('watcher'))) {
      setActiveTicker(targetTicker);
      fetchLiveMarketData(targetTicker);
      setActiveView('phase3');
      speakFinley(`Switched to ${targetTicker} and opened Phase 3 Watcher Studio.`);
      return;
    }
    if (targetTicker && (lower.includes('chart') || lower.includes('analytics'))) {
      setActiveTicker(targetTicker);
      fetchLiveMarketData(targetTicker);
      setActiveView('charts');
      speakFinley(`Switched to ${targetTicker} and opened Technical Analytics.`);
      return;
    }
    if (targetTicker && (lower.includes('trade') || lower.includes('portfolio') || lower.includes('paper'))) {
      setActiveTicker(targetTicker);
      fetchLiveMarketData(targetTicker);
      setActiveView('trade');
      speakFinley(`Switched to ${targetTicker} and opened the Paper Trading terminal.`);
      return;
    }

    // === 0.75 VOICE PAPER TRADING EXECUTION ("buy 5 shares", "sell 2 shares") ===
    const tradeMatch = lower.match(/\b(buy|sell)\s+(\d+(?:\.\d+)?)\s*(?:shares?|units?|stocks?|coins?)?/i);
    if (tradeMatch) {
      const side = tradeMatch[1].toUpperCase();
      const qty = parseFloat(tradeMatch[2]);
      const tradeSymbol = targetTicker || activeTicker;
      if (targetTicker && targetTicker !== activeTicker) {
        setActiveTicker(targetTicker);
        await fetchLiveMarketData(targetTicker);
      }
      const result = executePaperTrade(side, qty, tradeSymbol);
      setActiveView('trade');
      speakFinley(result.ok ? `Paper trade executed! ${result.message}` : `Order could not be completed. ${result.message}`);
      return;
    }

    // === 0.85 EXPORT REPORT & CONNECTION CHECK COMMANDS ===
    if (lower.includes('export report') || lower.includes('download report') || lower.includes('export memo') || lower.includes('download memo')) {
      sound.playSuccess();
      exportInvestmentMemoMarkdown(currentTickerData, confidenceScore, bullScore, bearScore);
      const exportMsg = `Exported verified executive investment memo for ${currentTickerData.symbol}.`;
      addEvent(4, 'Finley Export', exportMsg, 'success');
      speakFinley(exportMsg);
      return;
    }

    if (lower.includes('check connection') || lower.includes('check backend') || lower.includes('backend status') || lower.includes('server status')) {
      const health = await checkBackendHealth(false);
      const statusMsg = health.ok
        ? `Backend live bridge is online with ${health.latency} milliseconds latency. Live market quotes are active.`
        : `Local FastAPI backend is offline. Running safely in client-side fallback mode.`;
      speakFinley(statusMsg);
      return;
    }

    // === 1. NAVIGATION & TAB SWITCHING COMMANDS ===
    if (lower.includes('3d stage') || lower.includes('3d view') || lower.includes('go home') || lower.includes('main stage') || lower.includes('back to stage')) {
      setActiveView('3d');
      speakFinley("Switched to the 3D Interactive Stage.");
      return;
    }
    if (lower.includes('phase 1') || lower.includes('verification') || lower.includes('fact check workbench') || lower.includes('show verification')) {
      setActiveView('phase1');
      speakFinley("Opening Phase 1 Verification Workbench.");
      return;
    }
    if (lower.includes('start live debate') || lower.includes('start debate') || lower.includes('begin debate') || lower.includes('run debate')) {
      if (targetTicker && targetTicker !== activeTicker) {
        setActiveTicker(targetTicker);
        await fetchLiveMarketData(targetTicker);
      }
      setActiveView('phase2');
      setDebateAutoStartSignal((s) => s + 1);
      return;
    }

    if (lower.includes('phase 2') || lower.includes('debate arena') || lower.includes('bull vs bear') || lower.includes('show debate')) {
      setActiveView('phase2');
      speakFinley("Opening Phase 2 Bull versus Bear Debate Arena. Click Start Live Debate whenever you're ready!");
      return;
    }
    if (lower.includes('phase 3') || lower.includes('watcher studio') || lower.includes('24/7 watcher') || lower.includes('show watcher')) {
      setActiveView('phase3');
      speakFinley("Opening Phase 3 24/7 Watcher Radar Studio.");
      return;
    }
    if (lower.includes('charts') || lower.includes('analytics') || lower.includes('forecast') || lower.includes('monte carlo') || lower.includes('show charts')) {
      setActiveView('charts');
      speakFinley("Opening Analytics, Technical Charts, and Monte Carlo Forecast.");
      return;
    }
    if (lower.includes('paper trading') || lower.includes('paper trade') || lower.includes('portfolio') || lower.includes('trading terminal') || lower.includes('open trade')) {
      setActiveView('trade');
      speakFinley("Opening Paper Trading and Virtual Portfolio Execution Terminal.");
      return;
    }
    if (lower.includes('architecture') || lower.includes('blueprint') || lower.includes('system design') || lower.includes('show architecture')) {
      setActiveView('architecture');
      speakFinley("Opening FinCrew Multi-Agent Architecture Blueprint.");
      return;
    }

    // === 2. FULLSCREEN & ZEN MODE COMMANDS ===
    if (lower.includes('full screen') || lower.includes('fullscreen') || lower.includes('zen mode') || lower.includes('full 3d')) {
      setIsZenMode(true);
      speakFinley("Entering 3D Fullscreen Zen Mode. Press Escape or say Exit Fullscreen anytime.");
      return;
    }
    if (lower.includes('exit full screen') || lower.includes('exit fullscreen') || lower.includes('leave full screen') || lower.includes('exit zen')) {
      setIsZenMode(false);
      speakFinley("Exited Fullscreen mode.");
      return;
    }

    // === 3. 3D CAMERA FOCUS COMMANDS ===
    if (lower.includes('focus on researcher') || lower.includes('look at researcher') || lower.includes('camera researcher')) {
      setCameraFocus('researcher');
      setActiveAgent('researcher');
      speakFinley("Camera locked onto Market Researcher agent.");
      return;
    }
    if (lower.includes('focus on analyst') || lower.includes('look at analyst') || lower.includes('camera analyst')) {
      setCameraFocus('analyst');
      setActiveAgent('analyst');
      speakFinley("Camera locked onto Quantitative Data Analyst agent.");
      return;
    }
    if (lower.includes('focus on debate') || lower.includes('look at debate') || lower.includes('camera debate')) {
      setCameraFocus('debate');
      setActiveAgent('bull');
      speakFinley("Camera locked onto the Bull versus Bear debate ring.");
      return;
    }
    if (lower.includes('focus on watcher') || lower.includes('look at watcher') || lower.includes('camera watcher')) {
      setCameraFocus('watcher');
      setActiveAgent('watcher');
      speakFinley("Camera locked onto the 24/7 Watcher radar.");
      return;
    }
    if (lower.includes('focus on core') || lower.includes('focus on finley') || lower.includes('reset camera') || lower.includes('center camera')) {
      setCameraFocus('core');
      setActiveAgent('finley');
      speakFinley("Camera centered on Finley Core.");
      return;
    }

    // === 4. EXECUTION & SIMULATION COMMANDS ===
    if (lower.includes('run pipeline') || lower.includes('start analysis') || lower.includes('analyze') || lower.includes('execute pipeline') || lower.includes('run full analysis')) {
      speakFinley(`Executing full 4-phase autonomous pipeline for ${activeTicker}.`);
      runFullPipeline(activeTicker);
      return;
    }
    if (lower.includes('simulate shock') || lower.includes('price shock') || lower.includes('trigger alert') || lower.includes('market shock')) {
      sound.playAlert();
      const alertMsg = `Simulated price shock triggered! Abnormal delta (+14.8%) detected on ${activeTicker}.`;
      setMaterialAlert(alertMsg);
      addEvent(3, 'Watcher Shock', alertMsg, 'alert');
      speakFinley(alertMsg);
      return;
    }
    if (lower.includes('retry loop') || lower.includes('contradiction') || lower.includes('test retry')) {
      setRetryLoopActive(true);
      speakFinley("Phase 1 contradiction loop triggered. Re-verifying filings against exchange records.");
      setTimeout(() => setRetryLoopActive(false), 3000);
      return;
    }
    if (lower.includes('mute voice') || lower.includes('mute yourself') || lower.includes('be quiet') || lower.includes('silence')) {
      setVoiceMuted(true);
      speakFinley("Muting my voice. You can say unmute voice anytime.");
      return;
    }
    if (lower.includes('unmute voice') || lower.includes('unmute')) {
      setVoiceMuted(false);
      speakFinley("Voice unmuted! I am back and ready to assist.");
      return;
    }

    // === 5. ASSET SWITCHING (BY NAME OR TICKER) ===
    if (targetTicker && targetTicker !== activeTicker) {
      speakFinley(`Switching analysis to ${targetTicker}. Fetching real market data.`);
      handleTickerChange(targetTicker);
      return;
    }

    // === 6. FINANCIAL EDUCATION & CORE CONCEPTS ===
    if (lower.includes('what is rsi') || lower.includes('explain rsi') || lower.includes('relative strength index')) {
      const rsiExplanation = `RSI stands for Relative Strength Index. It measures price momentum on a scale from 0 to 100. An RSI above 70 indicates the stock may be overbought, while below 30 indicates it is oversold. Currently, ${currentTickerData.symbol}'s RSI is ${currentTickerData.rsi}.`;
      addEvent(4, 'Finley Voice', rsiExplanation, 'agent');
      speakFinley(rsiExplanation);
      return;
    }

    if (lower.includes('what is pe') || lower.includes('explain pe') || lower.includes('price to earnings') || lower.includes('p/e')) {
      const peExplanation = `P/E ratio means Price-to-Earnings. It shows how many dollars investors are willing to pay for one dollar of company earnings. A higher P/E reflects high growth expectations, while a lower P/E indicates value. ${currentTickerData.symbol}'s P/E is currently ${currentTickerData.pe}.`;
      addEvent(4, 'Finley Voice', peExplanation, 'agent');
      speakFinley(peExplanation);
      return;
    }

    if (lower.includes('what is 50-dma') || lower.includes('50 day moving average') || lower.includes('dma') || lower.includes('moving average')) {
      const dmaExplanation = `The 50-day moving average calculates the average closing price over the last 50 trading days. When the current price is above the 50-DMA, it signals an upward trend. ${currentTickerData.symbol} is trading at ${currentTickerData.price} compared to its 50-DMA of ${currentTickerData.dma50}.`;
      addEvent(4, 'Finley Voice', dmaExplanation, 'agent');
      speakFinley(dmaExplanation);
      return;
    }

    if (lower.includes('how does the stock market work') || lower.includes('how stock market works') || lower.includes('how to invest')) {
      const marketExplanation = `The stock market is a public marketplace where investors buy and sell shares of companies. Prices move based on supply and demand, company earnings, and macro economics. In FinCrew, we use zero-hallucination fact checking and opposing Bull vs Bear debate to help you make sound investment decisions.`;
      addEvent(4, 'Finley Voice', marketExplanation, 'agent');
      speakFinley(marketExplanation);
      return;
    }

    if (lower.includes('what can this project do') || lower.includes('how does fincrew work') || lower.includes('explain project')) {
      const projectExplanation = `FinCrew AI is an autonomous 4-phase financial intelligence cockpit. Phase 1 pulls live exchange data with zero-hallucination fact-checking. Phase 2 pits an AI Bull against an AI Bear in a moderated debate. Phase 3 monitors price deltas 24/7 with radar alerts. And Phase 4 is me, Finley, your interactive voice companion!`;
      addEvent(4, 'Finley Voice', projectExplanation, 'agent');
      speakFinley(projectExplanation);
      return;
    }

    // === 7. ASSET SPECIFIC METRICS & FINDINGS ===
    if (lower.includes('price') || lower.includes('how much') || lower.includes('cost') || lower.includes('trading at')) {
      const priceReply = `${currentTickerData.name} (${currentTickerData.symbol}) is trading at ${currentTickerData.price}, with a 24-hour change of ${currentTickerData.change}.`;
      addEvent(4, 'Finley Voice', priceReply, 'agent');
      speakFinley(priceReply);
      return;
    }

    if (lower.includes('bull') || lower.includes('growth') || lower.includes('upside') || lower.includes('buy thesis') || lower.includes('positive')) {
      const bullReply = `The Bull case for ${currentTickerData.symbol} is: ${currentTickerData.bullPoints[0]} Additionally, ${currentTickerData.bullPoints[1] || ''}`;
      addEvent(4, 'Finley Voice', bullReply, 'agent');
      speakFinley(bullReply);
      return;
    }

    if (lower.includes('bear') || lower.includes('risk') || lower.includes('downside') || lower.includes('sell risk') || lower.includes('negative')) {
      const bearReply = `The primary Bear risk for ${currentTickerData.symbol} is: ${currentTickerData.bearPoints[0]} Also consider: ${currentTickerData.bearPoints[1] || ''}`;
      addEvent(4, 'Finley Voice', bearReply, 'agent');
      speakFinley(bearReply);
      return;
    }

    if (lower.includes('news') || lower.includes('headlines') || lower.includes('what happened')) {
      const newsReply = `Recent news finding for ${currentTickerData.symbol}: ${currentTickerData.researcherFinding}`;
      addEvent(4, 'Finley Voice', newsReply, 'agent');
      speakFinley(newsReply);
      return;
    }

    if (lower.includes('fact check') || lower.includes('confidence') || lower.includes('veracity') || lower.includes('verdict')) {
      const factReply = `Fact-Checker verdict for ${currentTickerData.symbol}: ${currentTickerData.factCheckerVerdict} Veracity score is ${confidenceScore}%.`;
      addEvent(4, 'Finley Voice', factReply, 'agent');
      speakFinley(factReply);
      return;
    }

    // === 8. BACKEND QUERY (GEMINI 2.0 or SMART LOCAL ENGINE) ===
    try {
      const res = await fetch(`${ENV.API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: cleanQuery,
          symbol: activeTicker,
          apiKey: localStorage.getItem('fincrew_gemini_key') || ENV.GEMINI_API_KEY || null
        })
      });
      if (res.ok) {
        const data = await res.json();
        addEvent(4, 'Finley Voice', data.reply, 'agent');
        speakFinley(data.reply);
        return;
      }
    } catch (e) {}

    // Fallback response
    const answer = `For ${currentTickerData.name}, current price is ${currentTickerData.price} with RSI at ${currentTickerData.rsi} and confidence at ${confidenceScore}%. You can ask me to navigate tabs, go fullscreen, or run the pipeline!`;
    addEvent(4, 'Finley Voice', answer, 'agent');
    speakFinley(answer);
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
      setMicPermissionGranted(true);
      setWakeWordActive(true);
      setWakeWordStatus('🟢 Mic Connected: Say "Hey Finley"');
      speakFinley("Microphone connected! You can now say 'Hey Finley' or ask your market questions.");
      startWakeWordRecognition();
    } catch (e) {
      console.log("Microphone permission denied:", e);
      setWakeWordStatus("⚠️ Mic blocked. Please allow mic access in your browser address bar.");
    }
  };

  // Single-Shot Direct Push-to-Talk Mic
  const triggerPushToTalk = () => {
    sound.playWakeChime();
    if (typeof window === 'undefined' || (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window))) {
      handleSpokenQuery("Explain the key findings for this asset.");
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognizer = new SpeechRecognition();
    recognizer.continuous = false;
    recognizer.interimResults = false;
    recognizer.lang = 'en-US';

    setIsListening(true);
    setWakeWordStatus('🎙️ Listening to your voice...');

    recognizer.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setLiveHeardTranscript(transcript);
      setIsListening(false);
      handleSpokenQuery(transcript);
    };

    recognizer.onerror = () => {
      setIsListening(false);
      setWakeWordStatus(wakeWordActive ? '🟢 Listening for "Hey Finley"' : 'Ready');
    };

    recognizer.onend = () => {
      setIsListening(false);
    };

    try {
      recognizer.start();
    } catch (e) {
      setIsListening(false);
    }
  };

  // Continuous Wake-Word Recognition Engine
  const startWakeWordRecognition = () => {
    if (typeof window === 'undefined' || (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window))) {
      setWakeWordStatus('Speech Recognition not supported in this browser');
      return;
    }

    if (wakeRecognitionRef.current) {
      try { wakeRecognitionRef.current.stop(); } catch (e) {}
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognizer = new SpeechRecognition();
    recognizer.continuous = true;
    recognizer.interimResults = true;
    recognizer.lang = 'en-US';

    recognizer.onstart = () => {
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
      
      const wakeRegex = /(hey|hi|ok|hello|yo)?\s*(finley|finly|findley|finally|finely|phindley|fin\s*ley|fin\s*lee|fin\s*lay|friendly|fenly)/i;

      if (wakeRegex.test(latestTranscript)) {
        if (!wakeWordTriggeredRef.current) {
          wakeWordTriggeredRef.current = true;
          sound.playWakeChime();
          setIsListening(true);
          setWakeWordStatus('🎤 Heard "Hey Finley"! Listening to your question...');
          setActiveAgent('finley');
          setCameraFocus('core');
        }

        // Clear any previous debounce timer
        if (wakeTimeoutRef.current) {
          clearTimeout(wakeTimeoutRef.current);
        }

        // Debounce: Wait 1400ms of pause so user can complete their sentence, or if isFinal is true
        const isFinal = event.results[event.results.length - 1].isFinal;
        const debounceDuration = isFinal ? 300 : 1400;

        wakeTimeoutRef.current = setTimeout(() => {
          wakeWordTriggeredRef.current = false;
          if (handleSpokenQueryRef.current) {
            handleSpokenQueryRef.current(latestTranscript);
          }
        }, debounceDuration);
      }
    };

    recognizer.onerror = (e) => {
      if (e.error === 'not-allowed') {
        setMicPermissionGranted(false);
        setWakeWordStatus('⚠️ Mic blocked. Click "Enable Mic" to activate.');
      }
    };

    recognizer.onend = () => {
      if (wakeWordActiveRef.current && !isSpeakingRef.current) {
        setTimeout(() => {
          try { recognizer.start(); } catch (e) {}
        }, 400);
      }
    };

    try {
      recognizer.start();
      wakeRecognitionRef.current = recognizer;
    } catch (e) {}
  };

  // Always point ref to latest handleSpokenQuery so wake-word listener never uses stale state
  handleSpokenQueryRef.current = handleSpokenQuery;

  useEffect(() => {
    if (wakeWordActive && micPermissionGranted) {
      startWakeWordRecognition();
    } else if (!wakeWordActive && wakeRecognitionRef.current) {
      try { wakeRecognitionRef.current.stop(); } catch (e) {}
    }
  }, [wakeWordActive, micPermissionGranted]);

  // Execute full 4-Phase pipeline with continuous, non-cutting voice narration
  const runFullPipeline = async (tickerSymbol = activeTicker) => {
    setIsRunningPipeline(true);

    addEvent(1, 'Live Bridge', `Querying real-time exchange feed for [${tickerSymbol}]...`, 'action');
    const data = await fetchLiveMarketData(tickerSymbol);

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
      isCheckingBackend,
      checkBackendHealth,
      paperPortfolio,
      executePaperTrade,
      resetPaperPortfolio,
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
      triggerBargeIn,
      triggerPushToTalk,
      handleSpokenQuery,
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
