/**
 * FinCrew AI — Scripted Guided Tour Engine (Phase D)
 * 0 Gemini calls. One modular tour definition per feature so any single feature
 * or the entire application can be taught interactively.
 *
 * Every explanation, formula, and limit is written directly from FinCrew AI's
 * actual backend & frontend source code. Demonstrations are strictly read-only
 * and never place trades or modify user data without explicit confirmation.
 */

export const FEATURE_TOUR_ORDER = [
  'stage',
  'verification',
  'debate',
  'watcher',
  'analytics',
  'paper_trading',
  'voice_chat',
];

export const FEATURE_TOURS = {
  stage: {
    id: 'stage',
    title: '3D Stage & Multi-Agent Pipeline',
    shortLabel: '3D Stage',
    view: '3d',
    highlightTarget: 'run-pipeline',
    whatItDoes:
      'Coordinates FinCrew AI’s 7 specialized Python agents (Market Researcher, Data Analyst, Fact-Checker, Bull, Bear, Report Writer, and Watcher) and streams live agent events over Server-Sent Events (SSE) while visualizing agent activity on the 3D stage.',
    whyUseful:
      'Gives you a single cockpit to switch any NSE, NASDAQ, NYSE, or Crypto ticker and watch live data collection, verification, and synthesis happen transparently with real backend latencies.',
    howCalculated:
      'Backend `FinleyOrchestrator` runs `MarketResearcherAgent` (Google News RSS via feedparser) and `DataAnalystAgent` (6-month `yfinance` OHLCV) concurrently with `asyncio.gather()`, pushes live events through an `asyncio.Queue` over `GET /api/pipeline/stream/{symbol}`, and measures wall-clock latency with `time.perf_counter()`.',
    limits:
      'Market snapshots use a 60-second in-memory TTL cache (bypassed on explicit fresh checks), and Yahoo Finance quotes may be delayed up to 15 minutes. If the backend is offline, the UI switches to local cached/fallback snapshots.',
    howToTry:
      'Pick a quick ticker (e.g. NVDA or RELIANCE) or click the highlighted "Run Pipeline" button in the header to watch all 4 phases stream live.',
    spokenScript:
      'Welcome to the 3D Stage and multi-agent cockpit! Clicking Run Pipeline launches our 7 Python agents in parallel over live SSE streaming. Market data comes from yfinance and Google News RSS with a 60-second cache, and quotes may be delayed up to 15 minutes. Try clicking Run Pipeline or switching a ticker anytime.',
  },

  verification: {
    id: 'verification',
    title: 'Phase 1: Zero-Hallucination Verification',
    shortLabel: 'Verification',
    view: 'phase1',
    highlightTarget: 'nav-phase1',
    whatItDoes:
      'Audits quantitative KPIs against 6-month exchange history and live RSS headlines, detects contradictions between headline sentiment and technical momentum, and triggers an automated reconciliation retry loop if needed.',
    whyUseful:
      'Prevents fabricated numbers or hype-driven bias from entering the Bull/Bear debate or final memorandum.',
    howCalculated:
      'Pandas computes 14-day RSI as `100 - 100 / (1 + AvgGain/AvgLoss)`, `50-DMA` as `Close.rolling(50).mean()`, and daily change `(Close - PrevClose)/PrevClose * 100`. Sentiment blends 55% news polarity (55% financial lexicon + 45% VADER compound) with 45% technical momentum, clamped to 15–95. Fact-Checker veracity starts at 96.4% with deductions (-1.8 missing P/E, -2.5 missing RSS, -1.2 extreme RSI >75 or <25, -3.0 if contradiction retry triggers when sentiment >80 with RSI <30 or sentiment <25 with RSI >75).',
    limits:
      'Veracity measures internal consistency between exchange OHLCV data and RSS headlines, not future price accuracy. Missing exchange fundamentals (e.g., index P/E = N/A) lower confidence.',
    howToTry:
      'Open the Verification tab (highlighted above) to inspect verified KPIs, live headlines, or test the contradiction retry loop.',
    spokenScript:
      'Here is Phase 1 Verification. Our Data Analyst computes 14-day RSI and 50-day moving average in Pandas, while sentiment blends VADER and our financial lexicon with technical momentum. Our Fact-Checker starts at 96.4 percent veracity and automatically triggers a reconciliation loop if news hype contradicts extreme RSI. Remember, veracity checks data consistency, not future returns.',
  },

  debate: {
    id: 'debate',
    title: 'Phase 2: Bull vs. Bear Debate Arena',
    shortLabel: 'Debate Arena',
    view: 'phase2',
    highlightTarget: 'nav-phase2',
    whatItDoes:
      'Stages a 3-round adversarial debate between the Bull Agent and Bear Agent grounded strictly in verified metrics, lets you inject your own thesis or question into the closing synthesis, and exports A4 PDF, HTML, or Markdown executive memos.',
    whyUseful:
      'Forces both upside catalysts and downside risks onto the table before you make any decision, countering confirmation bias.',
    howCalculated:
      'Bull and Bear arguments pull directly from verified price, 50-DMA spread, RSI(14), P/E, drawdown, and sentiment score. Closing synthesis adjusts the Bull/Bear bias score with your input via Google Gemini (`GEMINI_MODEL`) or falls back transparently to FinCrew’s deterministic synthesizer. PDF reports are compiled server-side with `fpdf2`.',
    limits:
      'Debate narratives are educational analysis, not financial advice. Rate limits apply (10 requests/min on debate endpoints) and rule-based fallback activates automatically when no Gemini key is configured or quota is hit.',
    howToTry:
      'In the Debate Arena tab, start a live debate, type a custom counter-question, or click Export PDF to download an institutional memo.',
    spokenScript:
      'Welcome to the Phase 2 Debate Arena. Here the Bull and Bear agents argue both sides using verified live metrics, and you can add your own question into the closing synthesis. You can also export an A4 PDF memo compiled by our backend. Everything here is educational analysis, never financial advice.',
  },

  watcher: {
    id: 'watcher',
    title: 'Phase 3: 24/7 Live Watcher Studio',
    shortLabel: '24/7 Watcher',
    view: 'phase3',
    highlightTarget: 'nav-phase3',
    whatItDoes:
      'Locks a baseline price and sentiment snapshot for an asset in the database and evaluates incoming quotes against your materiality thresholds, firing alerts only on meaningful moves while suppressing minor market noise.',
    whyUseful:
      'Saves you from staring at price charts all day while filtering out routine 0.5% intraday wiggle.',
    howCalculated:
      'Backend `WatcherAgent.evaluate()` computes `priceDeltaPct = ((currentPrice - baselinePrice) / baselinePrice) * 100` and `sentimentDelta = currentSentiment - baselineSentiment`. An alert persists only when `|priceDeltaPct| >= priceThreshold` (default 3.0%, allowed 0.1%–50%) OR `|sentimentDelta| >= sentimentThreshold` (default 15 pts, allowed 1–100).',
    limits:
      'Polling interval has a minimum of 10 seconds (default 30s), quotes from Yahoo Finance may be delayed up to 15 minutes, and rules/alerts are stored in the single default workspace database.',
    howToTry:
      'In the 24/7 Watcher tab, review the threshold sliders, click Scan Now to evaluate live deltas, or try a simulated shock preview (without affecting your portfolio).',
    spokenScript:
      'This is Phase 3, the 24/7 Watcher Studio. It locks a baseline price and sentiment in the database and triggers an alert only when absolute price change reaches your percentage threshold, 3 percent by default, or sentiment shifts by 15 points or more. Smaller moves are suppressed as noise. Polling is at least every 10 seconds on potentially delayed quotes.',
  },

  analytics: {
    id: 'analytics',
    title: 'Analytics & Monte Carlo GBM Forecast',
    shortLabel: 'Analytics',
    view: 'charts',
    highlightTarget: 'nav-charts',
    whatItDoes:
      'Visualizes 6-month historical price, 50-DMA, RSI(14), normalized volume, real agent telemetry latencies, and a live 90-day NumPy Monte Carlo Geometric Brownian Motion (GBM) probability fan chart.',
    whyUseful:
      'Shows a realistic range of probabilistic outcomes (P10 Bear, P50 Median, P90 Bull) and historical volatility instead of a single misleading point prediction.',
    howCalculated:
      'Backend `run_monte_carlo_gbm()` computes empirical daily log returns `r_t = ln(P_t / P_{t-1})`, mean drift `mu`, and unbiased sample std `sigma` (`ddof=1`), then simulates 500 vectorized paths (50–2000 supported, horizon 5–252 trading days) via `S_{t+1} = S_t * exp((mu - 0.5 * sigma^2) + sigma * Z)`. Annualized volatility is `sigma * sqrt(252) * 100`.',
    limits:
      'Requires at least 5 historical price sessions. GBM assumes constant drift/volatility and log-normal returns—it cannot predict earnings surprises, black-swan crashes, or macro regime shifts.',
    howToTry:
      'Open the Analytics tab (highlighted above) to inspect the P10 / P50 / P90 Monte Carlo targets, upside probability, and per-agent latency breakdown.',
    spokenScript:
      'Here is the Analytics and Monte Carlo Forecast view. Our backend runs 500 vectorized Geometric Brownian Motion paths from empirical daily log returns to estimate P10 bear, P50 median, and P90 bull targets plus annualized volatility. Keep in mind GBM assumes steady volatility and cannot predict earnings surprises or sudden market shocks.',
  },

  paper_trading: {
    id: 'paper_trading',
    title: 'Paper Trading Terminal (Virtual Wallet)',
    shortLabel: 'Paper Trade',
    view: 'trade',
    highlightTarget: 'nav-trade',
    whatItDoes:
      'Lets you practice buying and selling US/Crypto and Indian NSE assets with virtual cash, tracking open holdings, average entry prices, realized/unrealized P&L, and full trade history persisted in SQLite/PostgreSQL.',
    whyUseful:
      'Lets you test position sizing and investment hypotheses risk-free with real exchange prices before risking real money.',
    howCalculated:
      'Starts with $100,000 USD and ₹10,00,000 INR virtual cash. Buys update weighted-average cost as `newAvg = (oldQty * oldAvg + qty * price) / (oldQty + qty)`. Open unrealized P&L is `(livePrice - avgPrice) * qty`, and sells record realized P&L as `(sellPrice - avgPrice) * qty`.',
    limits:
      'Strictly simulated—zero brokerage fees, taxes, or order-book slippage are modeled. Guided tour demonstrations NEVER execute trades or reset your wallet; any Finley trade or reset always requires your explicit Confirm.',
    howToTry:
      'In the Paper Trade tab, inspect your USD and INR wallets, or test saying "Buy 5 shares of NVDA" in Finley chat—notice Finley asks you to Confirm or Cancel first.',
    spokenScript:
      'This is the Paper Trading Terminal with virtual wallets of 100,000 US dollars and 10 lakh Indian rupees. Weighted average entry cost, unrealized P and L, and realized P and L are all computed by our backend and saved in the database. No slippage or brokerage is modeled, and this tour will never place a trade or touch your wallet without your confirmation.',
  },

  voice_chat: {
    id: 'voice_chat',
    title: 'Finley Voice & Chat Companion',
    shortLabel: 'Voice & Chat',
    view: '3d',
    highlightTarget: 'help-tour',
    whatItDoes:
      'Shares one unified brain across "Hey Finley" voice commands and the bottom-right Chat Drawer—operating app views, resolving company names dynamically, answering grounded follow-up questions with reload-safe memory, and teaching any feature on demand.',
    whyUseful:
      'Gives you hands-free navigation, transparent tool grounding, and conversational follow-ups like asking "What about its P/E?" right after analyzing a stock.',
    howCalculated:
      'Clear commands and guided tours run on the strict local router with 0 Gemini calls. Open questions call `POST /api/finley/assist` (capped at <= 2 Gemini calls with a 30-second cache, validated tool arguments, and automatic HTTP 429 fallback). Chat history persists via `/api/finley/history` with `localStorage` offline fallback.',
    limits:
      'Voice recognition uses the browser’s built-in Web Speech API (Chrome/Edge recommended). Destructive actions—trades, portfolio resets, and clearing chat history—always require explicit confirmation.',
    howToTry:
      'Open "Chat with Finley" on the bottom-right and try asking "What do you think, can I invest in NVDA?", then follow up with "What about its P/E?", or click the Help button anytime to replay a tour.',
    spokenScript:
      'Finally, meet Finley Voice and Chat! Both share one unified router: clear commands and this tour use zero Gemini calls, while open questions use grounded backend tools with up to two Gemini calls and saved chat memory across reloads. You can ask follow-ups, request any feature tour, or click the Help button anytime.',
  },
};

export const TOUR_STORAGE_KEY = 'fincrew_tour_seen_v1';

/**
 * Resolves a feature scope ('all' or single feature id) into an ordered array of step objects.
 */
export const getTourStepsForScope = (scope = 'all') => {
  if (scope === 'all' || !scope) {
    return FEATURE_TOUR_ORDER.map((id) => FEATURE_TOURS[id]);
  }
  const step = FEATURE_TOURS[scope];
  return step ? [step] : FEATURE_TOUR_ORDER.map((id) => FEATURE_TOURS[id]);
};

/**
 * Pure state machine constructors & transitions (zero side effects — easy to unit-test).
 */
export const createTourState = (scope = 'all') => {
  const steps = getTourStepsForScope(scope);
  return {
    active: true,
    paused: false,
    pauseReason: null, // 'user' | 'question' | null
    scope: scope === 'all' || !FEATURE_TOURS[scope] ? 'all' : scope,
    steps,
    stepIndex: 0,
    repeatCounter: 0,
  };
};

export const getCurrentTourStep = (state) => {
  if (!state || !state.active || !Array.isArray(state.steps)) return null;
  return state.steps[state.stepIndex] || null;
};

export const tourNext = (state) => {
  if (!state || !state.active) return { state: null, completed: false };
  if (state.stepIndex + 1 >= state.steps.length) {
    return { state: null, completed: true };
  }
  return {
    state: {
      ...state,
      paused: false,
      pauseReason: null,
      stepIndex: state.stepIndex + 1,
    },
    completed: false,
  };
};

export const tourBack = (state) => {
  if (!state || !state.active) return { state: null, atStart: true };
  if (state.stepIndex <= 0) {
    return {
      state: { ...state, paused: false, pauseReason: null },
      atStart: true,
    };
  }
  return {
    state: {
      ...state,
      paused: false,
      pauseReason: null,
      stepIndex: state.stepIndex - 1,
    },
    atStart: false,
  };
};

export const tourRepeat = (state) => {
  if (!state || !state.active) return null;
  return {
    ...state,
    paused: false,
    pauseReason: null,
    repeatCounter: (state.repeatCounter || 0) + 1,
  };
};

export const tourPause = (state, reason = 'user') => {
  if (!state || !state.active) return null;
  return {
    ...state,
    paused: true,
    pauseReason: reason,
  };
};

export const tourResume = (state) => {
  if (!state || !state.active) return null;
  return {
    ...state,
    paused: false,
    pauseReason: null,
  };
};

export const tourExit = () => null;

/**
 * Matches user voice/chat phrases to either a tour start trigger or an active tour control.
 * Returns null if the message is not a tour command.
 */
export const matchTourTrigger = (rawText, isTourActive = false) => {
  const lower = String(rawText || '').trim().toLowerCase().replace(/[?!.]+$/g, '').trim();
  if (!lower) return null;

  // Active tour navigation & playback controls (0 Gemini calls)
  if (isTourActive) {
    if (/^(next|next step|continue|continue tour|go on|forward)$/.test(lower)) {
      return { type: 'control', control: 'next' };
    }
    if (/^(back|previous|previous step|go back)$/.test(lower)) {
      return { type: 'control', control: 'back' };
    }
    if (/^(repeat|repeat step|say that again|again)$/.test(lower)) {
      return { type: 'control', control: 'repeat' };
    }
    if (/^(pause|pause tour|hold on|wait)$/.test(lower)) {
      return { type: 'control', control: 'pause' };
    }
    if (/^(resume|resume tour|unpause|continue the tour)$/.test(lower)) {
      return { type: 'control', control: 'resume' };
    }
    if (/^(exit|exit tour|end tour|quit tour|stop tour|close tour|skip tour)$/.test(lower)) {
      return { type: 'control', control: 'exit' };
    }
  }

  // Single-feature & full-app tour triggers:
  // e.g. "show me how to use this app", "teach me paper trading", "Only teach me the watcher"
  const teachMatch = lower.match(
    /^(?:only\s+)?(?:teach me(?:\s+how to use)?|walk me through|guide me (?:through|on)|tour(?:\s+of)?|how (?:do i|to) use|show me how to use|only show me)\s+(?:the\s+|about\s+)?(.+)$/
  );
  if (teachMatch) {
    const target = teachMatch[1].trim();
    if (/\b(whole app|entire app|this app|everything|app|fincrew|all features|full tour|guided tour|get started)\b/.test(target)) {
      return { type: 'start', scope: 'all' };
    }
    if (/\b(paper trad(?:e|ing)?|portfolio|virtual wallet|trading terminal)\b/.test(target)) {
      return { type: 'start', scope: 'paper_trading' };
    }
    if (/\b(watcher|phase 3|radar|monitoring)\b/.test(target)) {
      return { type: 'start', scope: 'watcher' };
    }
    if (/\b(debate|debate arena|bull vs bear|phase 2|arena)\b/.test(target)) {
      return { type: 'start', scope: 'debate' };
    }
    if (/\b(verif(?:y|ication)?|fact[\s-]?check(?:er|ing)?|phase 1)\b/.test(target)) {
      return { type: 'start', scope: 'verification' };
    }
    if (/\b(analytics|charts?|forecast|monte carlo|gbm)\b/.test(target)) {
      return { type: 'start', scope: 'analytics' };
    }
    if (/\b(3d|stage|pipeline|orchestrat(?:e|or|ion)?)\b/.test(target)) {
      return { type: 'start', scope: 'stage' };
    }
    if (/\b(voice|chat|finley|assistant|commands)\b/.test(target)) {
      return { type: 'start', scope: 'voice_chat' };
    }
  }

  // Full-app tour triggers: e.g. "I am new, show me the whole app", "start tour", "guided tour"
  if (
    /\b(i am new|i'm new|new here)\b/.test(lower) &&
    /\b(show|tour|teach|guide|walk|app|how|start)\b/.test(lower)
  ) {
    return { type: 'start', scope: 'all' };
  }
  if (/^(?:start\s+)?(?:a\s+|the\s+)?(?:guided\s+|app\s+|full\s+)?tour$/.test(lower)) {
    return { type: 'start', scope: 'all' };
  }
  if (/^(?:please\s+)?show me (?:the\s+)?(?:whole|entire)\s+app$/.test(lower)) {
    return { type: 'start', scope: 'all' };
  }

  return null;
};
