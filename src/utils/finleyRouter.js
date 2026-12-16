/**
 * FinCrew AI — Finley Unified Router & Validated Tool Dispatcher (Phase A)
 * Single brain shared by both Voice ("Hey Finley") and the Chat Drawer.
 *
 * Flow:
 *   Input (voice or text)
 *     -> Confirmation gate (confirm/cancel pending trade or reset)
 *     -> Strict local router (0 Gemini calls for clear commands)
 *     -> Backend /api/finley/assist (Gemini function calling <= 2 calls or rule fallback)
 *     -> Validated client tool execution
 */

import { ENV } from '../config/env';
import { matchTourTrigger } from './guidedTour';

// Tightened wake-word regex: supports common phonetic variants of "Finley" while excluding false triggers ("friendly", "finally", "finely")
export const STRICT_WAKE_REGEX = /\b(?:(?:hey|hi|ok|okay|hello|yo)\s+)?(?:finley|finly|finlay|finnley|finlee|findley|phinley|phindley|fin\s+ley|fin\s+lee|fin\s+lay|fenly|fenley)\b/i;

export const stripWakeWord = (text) =>
  String(text || '')
    .replace(/^.*?\b(?:(?:hey|hi|ok|okay|hello|yo)\s+)?(?:finley|finly|finlay|finnley|finlee|findley|phinley|phindley|fin\s+ley|fin\s+lee|fin\s+lay|fenly|fenley)[,:\s]*/i, '')
    .trim();

// Open-ended questions, opinions, or "why" queries MUST bypass local templates and go to Gemini
const OPEN_QUESTION_REGEX = /\b(should i|can i invest|what do you think|why\b|compare|opinion|recommend|worth buying|good investment|pros and cons|what if|tell me about|explain why|is it safe|is .* a good)\b/i;

const CONFIRM_REGEX = /^(confirm|yes|yeah|yep|proceed|go ahead|execute|do it|ok|okay|sure)\b/i;
const CANCEL_REGEX = /^(cancel|no|nope|abort|stop|never\s*mind|dont|don't)\b/i;

// Offline fallback quick map only used if backend /api/tickers/resolve is unreachable
const OFFLINE_TICKER_FALLBACK = {
  nifty: 'NIFTY',
  'nifty 50': 'NIFTY',
  reliance: 'RELIANCE',
  tesla: 'TSLA',
  tsla: 'TSLA',
  nvidia: 'NVDA',
  nvda: 'NVDA',
  apple: 'AAPL',
  aapl: 'AAPL',
  microsoft: 'MSFT',
  msft: 'MSFT',
  bitcoin: 'BTC',
  btc: 'BTC',
  ethereum: 'ETH',
  eth: 'ETH',
  solana: 'SOL',
  sol: 'SOL',
  tcs: 'TCS',
  infosys: 'INFY',
  infy: 'INFY',
  'hdfc bank': 'HDFCBANK',
  hdfcbank: 'HDFCBANK',
  'tata motors': 'TATAMOTORS',
  tatamotors: 'TATAMOTORS',
};

/**
 * Dynamically resolves a company name or ticker via backend `/api/tickers/resolve`.
 * Returns { status: 'resolved'|'ambiguous'|'not_found', symbol?, name?, candidates?, message? }.
 */
export const resolveCompanyOrTicker = async (rawQuery) => {
  const cleaned = String(rawQuery || '').replace(/[?.!,]+$/g, '').trim();
  if (!cleaned) {
    return { status: 'not_found', message: 'No ticker or company name provided.' };
  }

  try {
    const res = await fetch(`${ENV.API_BASE_URL}/api/tickers/resolve?q=${encodeURIComponent(cleaned)}`);
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {}

  // Offline fallback when backend is unreachable
  const lower = cleaned.toLowerCase();
  if (OFFLINE_TICKER_FALLBACK[lower]) {
    return { status: 'resolved', symbol: OFFLINE_TICKER_FALLBACK[lower], name: cleaned };
  }
  const upper = cleaned.toUpperCase();
  if (/^[A-Z0-9.\-^]{1,12}$/.test(upper) && !cleaned.includes(' ')) {
    return { status: 'resolved', symbol: upper, name: upper };
  }
  return {
    status: 'not_found',
    message: `Backend is offline so I could not look up "${cleaned}". Try typing its exact ticker symbol (e.g., MSFT or RELIANCE).`,
  };
};

const resolveViewFromCommand = (lower) => {
  if (/\b(3d stage|3d view|go home|main stage|back to stage)\b/.test(lower)) return { view: '3d', label: '3D Interactive Stage' };
  if (/\b(phase 1|verification|fact check workbench|fact-check)\b/.test(lower)) return { view: 'phase1', label: 'Phase 1 Verification Workbench' };
  if (/\b(phase 2|debate arena|bull vs bear|debate)\b/.test(lower)) return { view: 'phase2', label: 'Phase 2 Debate Arena' };
  if (/\b(phase 3|watcher studio|24\/7 watcher|watcher)\b/.test(lower)) return { view: 'phase3', label: 'Phase 3 24/7 Watcher Studio' };
  if (/\b(charts|analytics|forecast|monte carlo)\b/.test(lower)) return { view: 'charts', label: 'Analytics & Monte Carlo Forecast' };
  if (/\b(paper trading|paper trade|portfolio|trading terminal)\b/.test(lower)) return { view: 'trade', label: 'Paper Trading Terminal' };
  if (/\b(architecture|blueprint|system design)\b/.test(lower)) return { view: 'architecture', label: 'System Architecture Blueprint' };
  return null;
};

/**
 * Executes a validated client-side action returned by either local router or Gemini function calling.
 * Reports actual outcome (never assumes success before completion).
 */
export const executeClientToolAction = async (action, ctx) => {
  if (!action || !action.type) return null;

  switch (action.type) {
    case 'navigate': {
      ctx.setActiveView(action.view);
      return `Opened the ${action.label || action.view} view.`;
    }
    case 'switch_asset': {
      ctx.setActiveTickerOnly(action.symbol);
      const data = await ctx.fetchLiveMarketData(action.symbol);
      return `Switched to ${data.name || action.symbol} (${action.symbol}) — current price ${data.price}.`;
    }
    case 'run_pipeline': {
      const sym = action.symbol || ctx.activeTicker;
      if (sym !== ctx.activeTicker) ctx.setActiveTickerOnly(sym);
      ctx.runFullPipeline(sym);
      return `Started the 4-phase multi-agent pipeline for ${sym}.`;
    }
    case 'start_debate': {
      const sym = action.symbol || ctx.activeTicker;
      if (sym !== ctx.activeTicker) {
        ctx.setActiveTickerOnly(sym);
        await ctx.fetchLiveMarketData(sym);
      }
      ctx.setActiveView('phase2');
      ctx.triggerAutoDebate();
      return `Opened Debate Arena and launched live Bull vs. Bear debate for ${sym}.`;
    }
    case 'watcher_action': {
      const sym = action.symbol || ctx.activeTicker;
      if (sym !== ctx.activeTicker) {
        ctx.setActiveTickerOnly(sym);
        await ctx.fetchLiveMarketData(sym);
      }
      ctx.setActiveView('phase3');
      if (action.action === 'simulate_shock') {
        ctx.triggerSimulatedShock(sym);
        return `Opened Phase 3 Watcher Studio and triggered simulated price shock alert on ${sym}.`;
      }
      return `Opened Phase 3 Watcher Studio for ${sym}.`;
    }
    case 'export_report': {
      const sym = action.symbol || ctx.activeTicker;
      if (action.format === 'pdf') {
        const downloaded = await ctx.downloadPdfMemo(sym);
        return downloaded
          ? `Downloaded institutional PDF memorandum for ${sym}.`
          : `Backend offline — exported print-ready HTML memorandum for ${sym} instead.`;
      }
      if (action.format === 'html') {
        ctx.exportHtmlMemo();
        return `Exported print-ready HTML executive memo for ${sym}.`;
      }
      ctx.exportMarkdownMemo();
      return `Exported verified Markdown executive memo for ${sym}.`;
    }
    default:
      return null;
  }
};

/**
 * Main unified Finley brain entry point shared by Voice and Chat Drawer.
 * Returns { reply, route, toolUsed, model, usedFallback, fallbackReason, rateLimited, pendingAction }.
 */
export const routeFinleyRequest = async (rawText, ctx) => {
  const cleanQuery = stripWakeWord(rawText);
  if (!cleanQuery) {
    return {
      reply: `Hey! I'm Finley. We're looking at ${ctx.activeTicker}. Ask me an investment question, switch assets, run the pipeline, or say "show commands".`,
      route: 'local_greeting',
      toolUsed: null,
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }

  const lower = cleanQuery.toLowerCase();

  // === 0. PENDING CONFIRMATION GATE (TRADES & PORTFOLIO RESET/DELETION) ===
  if (ctx.pendingConfirmation) {
    const pending = ctx.pendingConfirmation;
    if (CONFIRM_REGEX.test(lower)) {
      ctx.setPendingConfirmation(null);
      if (pending.type === 'paper_trade') {
        if (pending.symbol && pending.symbol !== ctx.activeTicker) {
          ctx.setActiveTickerOnly(pending.symbol);
          await ctx.fetchLiveMarketData(pending.symbol);
        }
        const res = await ctx.executePaperTrade(pending.side, pending.quantity, pending.symbol);
        ctx.setActiveView('trade');
        return {
          reply: res.ok
            ? `Confirmed and executed! ${res.message}`
            : `Order could not be executed: ${res.message}`,
          route: 'local_confirm_execute',
          toolUsed: 'execute_paper_trade',
          model: 'Finley Validated Tool Executor',
          usedFallback: false,
          fallbackReason: null,
        };
      }
      if (pending.type === 'reset_portfolio') {
        await ctx.resetPaperPortfolio();
        ctx.setActiveView('trade');
        return {
          reply: 'Confirmed! Your simulated portfolio has been reset to $100,000 USD and ₹10,00,000 INR.',
          route: 'local_confirm_execute',
          toolUsed: 'reset_portfolio',
          model: 'Finley Validated Tool Executor',
          usedFallback: false,
          fallbackReason: null,
        };
      }
      if (pending.type === 'clear_history') {
        await ctx.clearChatHistory();
        return {
          reply: 'Confirmed! Your Finley chat history has been cleared.',
          route: 'local_confirm_execute',
          toolUsed: 'clear_chat_history',
          model: 'Finley Validated Tool Executor',
          usedFallback: false,
          fallbackReason: null,
          skipHistoryPersist: true,
        };
      }
    }

    if (CANCEL_REGEX.test(lower)) {
      ctx.setPendingConfirmation(null);
      const label =
        pending.type === 'paper_trade'
          ? `${pending.side} ${pending.quantity} ${pending.symbol}`
          : pending.type === 'clear_history'
            ? 'chat history deletion'
            : 'portfolio reset';
      return {
        reply: `Cancelled the pending ${label}. No changes were made.`,
        route: 'local_confirm_cancel',
        toolUsed: 'cancel_pending_action',
        model: 'Finley Local Router (0 Gemini Calls)',
        usedFallback: false,
        fallbackReason: null,
      };
    }
  }

  // === 0.5 GUIDED TOUR TRIGGERS & CONTROLS (SCRIPTED, 0 GEMINI CALLS) ===
  const tourMatch = matchTourTrigger(cleanQuery, Boolean(ctx.tourState?.active));
  if (tourMatch && ctx.startTour) {
    if (tourMatch.type === 'start') {
      const step = ctx.startTour(tourMatch.scope, { speak: false });
      const total = tourMatch.scope === 'all' ? 7 : 1;
      const intro =
        tourMatch.scope === 'all'
          ? `Starting the full ${total}-step FinCrew AI Guided Tour! Step 1: ${step.title}. ${step.whatItDoes}`
          : `Starting the single-feature tour for ${step.title}. ${step.whatItDoes}`;
      return {
        reply: `${intro} Say "next", "back", "repeat", "pause", or "exit" anytime.`,
        spokenReply: step.spokenScript,
        route: 'local_guided_tour',
        toolUsed: 'start_guided_tour',
        model: 'Finley Scripted Tour (0 Gemini Calls)',
        usedFallback: false,
        fallbackReason: null,
      };
    }

    if (tourMatch.type === 'control') {
      if (tourMatch.control === 'next') {
        const res = ctx.nextTourStep({ speak: false });
        if (res.completed) {
          return {
            reply: 'You have completed the FinCrew AI Guided Tour! Click the Help button or ask "teach me <feature>" anytime.',
            spokenReply: 'You have completed the FinCrew AI Guided Tour! Ask me anytime if you want to explore a specific feature again.',
            route: 'local_guided_tour',
            toolUsed: 'tour_next',
            model: 'Finley Scripted Tour (0 Gemini Calls)',
            usedFallback: false,
            fallbackReason: null,
          };
        }
        return {
          reply: `Step ${res.stepIndex + 1} of ${res.total}: ${res.step.title}. ${res.step.whatItDoes}`,
          spokenReply: res.step.spokenScript,
          route: 'local_guided_tour',
          toolUsed: 'tour_next',
          model: 'Finley Scripted Tour (0 Gemini Calls)',
          usedFallback: false,
          fallbackReason: null,
        };
      }
      if (tourMatch.control === 'back') {
        const res = ctx.prevTourStep({ speak: false });
        return {
          reply: res.atStart
            ? `Already at the first step: ${res.step.title}.`
            : `Back to Step ${res.stepIndex + 1} of ${res.total}: ${res.step.title}. ${res.step.whatItDoes}`,
          spokenReply: res.step.spokenScript,
          route: 'local_guided_tour',
          toolUsed: 'tour_back',
          model: 'Finley Scripted Tour (0 Gemini Calls)',
          usedFallback: false,
          fallbackReason: null,
        };
      }
      if (tourMatch.control === 'repeat') {
        const res = ctx.repeatTourStep({ speak: false });
        return {
          reply: `Repeating ${res.step.title}: ${res.step.whatItDoes}`,
          spokenReply: res.step.spokenScript,
          route: 'local_guided_tour',
          toolUsed: 'tour_repeat',
          model: 'Finley Scripted Tour (0 Gemini Calls)',
          usedFallback: false,
          fallbackReason: null,
        };
      }
      if (tourMatch.control === 'pause') {
        ctx.pauseTour('user');
        return {
          reply: 'Guided tour paused. Feel free to ask any question, and say or click "resume tour" when ready.',
          spokenReply: 'Tour paused. Ask any question you like, and say resume tour when ready.',
          route: 'local_guided_tour',
          toolUsed: 'tour_pause',
          model: 'Finley Scripted Tour (0 Gemini Calls)',
          usedFallback: false,
          fallbackReason: null,
        };
      }
      if (tourMatch.control === 'resume') {
        const res = ctx.resumeTour({ speak: false });
        return {
          reply: `Resuming tour at Step ${res.stepIndex + 1} of ${res.total}: ${res.step.title}.`,
          spokenReply: `Resuming the tour. ${res.step.spokenScript}`,
          route: 'local_guided_tour',
          toolUsed: 'tour_resume',
          model: 'Finley Scripted Tour (0 Gemini Calls)',
          usedFallback: false,
          fallbackReason: null,
        };
      }
      if (tourMatch.control === 'exit') {
        ctx.exitTour();
        return {
          reply: 'Exited the guided tour. You can restart it anytime from the Help button or by asking "show me how to use this app".',
          spokenReply: 'Exited the guided tour. Let me know whenever you want a refresher.',
          route: 'local_guided_tour',
          toolUsed: 'tour_exit',
          model: 'Finley Scripted Tour (0 Gemini Calls)',
          usedFallback: false,
          fallbackReason: null,
        };
      }
    }
  }

  // If a guided tour is active and user asks a mid-tour question, pause automatically so they can resume after!
  let pausedTourForQuestion = false;
  if (ctx.tourState?.active && !ctx.tourState.paused && ctx.pauseTour) {
    ctx.pauseTour('question');
    pausedTourForQuestion = true;
  }

  // === 1. STRICT LOCAL COMMANDS (0 GEMINI CALLS) ===
  // Stop / Mute / Unmute
  if (/^(stop|stop talking|be quiet|silence|shut up|pause speech)$/.test(lower)) {
    ctx.stopSpeech();
    return {
      reply: 'Speech stopped.',
      route: 'local_control',
      toolUsed: 'stop_speech',
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
      silent: true,
    };
  }
  if (/^(mute|mute voice|mute yourself)$/.test(lower)) {
    ctx.setVoiceMuted(true);
    return {
      reply: 'Voice muted. Say or type "unmute voice" anytime.',
      route: 'local_control',
      toolUsed: 'mute_voice',
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }
  if (/^(unmute|unmute voice)$/.test(lower)) {
    ctx.setVoiceMuted(false);
    return {
      reply: 'Voice unmuted! I am back and ready to assist.',
      route: 'local_control',
      toolUsed: 'unmute_voice',
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }

  // Voice Commands Guide
  if (/^(show commands|voice commands|what can i say|command list|help)$/.test(lower)) {
    ctx.setIsVoiceGuideOpen(true);
    return {
      reply: 'Opened the Voice & Command Guide. You can navigate views, switch companies, run pipelines, or ask investment questions.',
      route: 'local_ui',
      toolUsed: 'open_commands_guide',
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }
  if (/^(close commands|hide commands|close guide)$/.test(lower)) {
    ctx.setIsVoiceGuideOpen(false);
    return {
      reply: 'Closed the commands guide.',
      route: 'local_ui',
      toolUsed: 'close_commands_guide',
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }

  // Fullscreen & 3D Camera controls
  if (/^(go\s+)?(full\s*screen|zen mode|full 3d)$/.test(lower)) {
    ctx.setIsZenMode(true);
    return {
      reply: 'Entered 3D Fullscreen Zen Mode. Press Escape or say "exit fullscreen" anytime.',
      route: 'local_ui',
      toolUsed: 'enter_fullscreen',
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }
  if (/^(exit|leave)\s+(full\s*screen|zen(\s+mode)?)$/.test(lower)) {
    ctx.setIsZenMode(false);
    return {
      reply: 'Exited fullscreen mode.',
      route: 'local_ui',
      toolUsed: 'exit_fullscreen',
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }

  const cameraMatch = lower.match(/^(?:focus on|look at|camera)\s+(researcher|analyst|debate|watcher|core|finley)$/);
  if (cameraMatch || /^(reset camera|center camera)$/.test(lower)) {
    const rawTarget = cameraMatch ? cameraMatch[1] : 'core';
    const focus = rawTarget === 'finley' ? 'core' : rawTarget;
    const agentMap = { researcher: 'researcher', analyst: 'analyst', debate: 'bull', watcher: 'watcher', core: 'finley' };
    ctx.setActiveView('3d');
    ctx.setCameraFocus(focus);
    ctx.setActiveAgent(agentMap[focus] || 'finley');
    return {
      reply: `Switched to the 3D Stage and focused the camera on ${focus}.`,
      route: 'local_camera',
      toolUsed: 'camera_focus',
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }

  // Clear trade commands -> ALWAYS require confirmation (never execute immediately!)
  const tradeMatch = lower.match(/^(?:please\s+)?(buy|sell)\s+(-?\d+(?:\.\d+)?)\s*(?:shares?|units?|stocks?|coins?)?(?:\s+of\s+(.+))?$/i);
  if (tradeMatch) {
    const side = tradeMatch[1].toUpperCase();
    const qty = parseFloat(tradeMatch[2]);
    if (!Number.isFinite(qty) || qty <= 0) {
      return {
        reply: 'Trade quantity must be a positive number greater than 0.',
        route: 'local_validation_error',
        toolUsed: 'prepare_paper_trade',
        model: 'Finley Validated Tool Registry',
        usedFallback: false,
        fallbackReason: null,
      };
    }

    const rawAsset = (tradeMatch[3] || '').trim();
    const isPronounRef = !rawAsset || /^(it|this|that|this stock|that stock|the stock|same stock|same one)$/i.test(rawAsset);
    let targetSym = isPronounRef ? (ctx.lastDiscussedSymbol || ctx.activeTicker) : ctx.activeTicker;
    if (!isPronounRef) {
      const resolved = await resolveCompanyOrTicker(rawAsset);
      if (resolved.status === 'ambiguous') {
        return {
          reply: resolved.message,
          route: 'local_ticker_ambiguous',
          toolUsed: 'resolve_ticker',
          model: 'Finley Dynamic Ticker Resolver',
          usedFallback: false,
          fallbackReason: null,
        };
      }
      if (resolved.status !== 'resolved') {
        return {
          reply: resolved.message || `I could not identify ticker "${rawAsset}".`,
          route: 'local_ticker_not_found',
          toolUsed: 'resolve_ticker',
          model: 'Finley Dynamic Ticker Resolver',
          usedFallback: false,
          fallbackReason: null,
        };
      }
      targetSym = resolved.symbol;
    }

    const assetData = targetSym === ctx.activeTicker ? ctx.tickerData : await ctx.fetchLiveMarketData(targetSym);
    const unitPrice = ctx.parsePriceNumber(assetData.price);
    const currency = String(assetData.price || '').includes('₹') ? '₹' : '$';
    const estTotal = Number((unitPrice * qty).toFixed(2));
    const pending = {
      type: 'paper_trade',
      side,
      quantity: qty,
      symbol: targetSym,
      unitPrice,
      estimatedTotal: estTotal,
      currency,
    };
    ctx.setPendingConfirmation(pending);
    return {
      reply: `Please confirm: ${side} ${qty} shares of ${targetSym} at ${currency}${unitPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (estimated ${currency}${estTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}). Say or type "confirm" to execute, or "cancel" to abort.`,
      route: 'local_confirm_required',
      toolUsed: 'prepare_paper_trade',
      resolvedSymbol: targetSym,
      pendingAction: pending,
      model: 'Finley Validated Tool Registry (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }

  // Clear portfolio reset/delete -> ALWAYS require confirmation
  if (/^(reset|clear|delete)\s+(my\s+)?(virtual\s+)?(portfolio|wallet|paper trading)$/.test(lower)) {
    const pending = { type: 'reset_portfolio' };
    ctx.setPendingConfirmation(pending);
    return {
      reply: 'Please confirm: Reset your virtual portfolio back to $100,000 USD and ₹10,00,000 INR and clear all holdings? Say or type "confirm" to proceed, or "cancel" to keep it.',
      route: 'local_confirm_required',
      toolUsed: 'prepare_reset_portfolio',
      pendingAction: pending,
      model: 'Finley Validated Tool Registry (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }

  // Clear chat history -> ALWAYS require confirmation (deletion safeguard)
  if (/^(clear|delete|reset)\s+(my\s+)?(chat|finley\s+)?history$/.test(lower)) {
    const pending = { type: 'clear_history' };
    ctx.setPendingConfirmation(pending);
    return {
      reply: 'Please confirm: Clear your saved Finley chat history? Say or type "confirm" to clear it, or "cancel" to keep your messages.',
      route: 'local_confirm_required',
      toolUsed: 'prepare_clear_history',
      pendingAction: pending,
      model: 'Finley Validated Tool Registry (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }

  // Strict imperative view navigation MUST run BEFORE ticker switching
  // so "Switch to Debate Arena" or "Open Phase 1" never triggers Yahoo ticker search
  if (!OPEN_QUESTION_REGEX.test(lower) && /^(open|go to|show|switch to|back to)\s+/.test(lower)) {
    const nav = resolveViewFromCommand(lower);
    if (nav) {
      const msg = await executeClientToolAction({ type: 'navigate', view: nav.view, label: nav.label }, ctx);
      return { reply: msg, route: 'local_nav', toolUsed: 'navigate_ui', model: 'Finley Local Router (0 Gemini Calls)', usedFallback: false, fallbackReason: null };
    }
  }

  // Clear Switch Asset (+ optional chained action: "switch to Microsoft and run pipeline")
  const switchMatch = lower.match(/^(?:switch to|change to|load|analyze)\s+(.+?)(?:\s+and\s+(run pipeline|start debate|start live debate|open .+))?$/i);
  if (switchMatch && !OPEN_QUESTION_REGEX.test(lower)) {
    const rawCompany = switchMatch[1].trim();
    const chained = (switchMatch[2] || '').trim();
    const resolved = await resolveCompanyOrTicker(rawCompany);

    if (resolved.status === 'ambiguous') {
      return {
        reply: resolved.message,
        route: 'local_ticker_ambiguous',
        toolUsed: 'resolve_ticker',
        model: 'Finley Dynamic Ticker Resolver',
        usedFallback: false,
        fallbackReason: null,
      };
    }
    if (resolved.status !== 'resolved') {
      return {
        reply: resolved.message || `Could not find a matching ticker for "${rawCompany}".`,
        route: 'local_ticker_not_found',
        toolUsed: 'resolve_ticker',
        model: 'Finley Dynamic Ticker Resolver',
        usedFallback: false,
        fallbackReason: null,
      };
    }

    const sym = resolved.symbol;
    if (chained.includes('run pipeline') || lower.startsWith('analyze ')) {
      ctx.setActiveTickerOnly(sym);
      ctx.runFullPipeline(sym);
      return {
        reply: `Resolved ${rawCompany} to ${sym} and started the 4-phase autonomous pipeline.`,
        route: 'local_switch_and_run',
        toolUsed: 'run_pipeline',
        model: 'Finley Local Router (0 Gemini Calls)',
        usedFallback: false,
        fallbackReason: null,
      };
    }
    if (chained.includes('debate')) {
      const msg = await executeClientToolAction({ type: 'start_debate', symbol: sym }, ctx);
      return {
        reply: msg,
        route: 'local_switch_and_debate',
        toolUsed: 'start_debate',
        model: 'Finley Local Router (0 Gemini Calls)',
        usedFallback: false,
        fallbackReason: null,
      };
    }
    if (chained) {
      const targetView = resolveViewFromCommand(chained);
      ctx.setActiveTickerOnly(sym);
      await ctx.fetchLiveMarketData(sym);
      if (targetView) ctx.setActiveView(targetView.view);
      return {
        reply: `Switched to ${sym}${targetView ? ` and opened ${targetView.label}` : ''}.`,
        route: 'local_switch_and_nav',
        toolUsed: 'switch_asset',
        model: 'Finley Local Router (0 Gemini Calls)',
        usedFallback: false,
        fallbackReason: null,
      };
    }

    const msg = await executeClientToolAction({ type: 'switch_asset', symbol: sym }, ctx);
    return {
      reply: msg,
      route: 'local_switch_asset',
      toolUsed: 'switch_asset',
      resolvedSymbol: sym,
      model: 'Finley Local Router (0 Gemini Calls)',
      usedFallback: false,
      fallbackReason: null,
    };
  }

  // Clear direct commands (only when NOT an open/opinion/"why" question)
  if (!OPEN_QUESTION_REGEX.test(lower)) {
    if (/^(run|start|execute)\s+(full\s+)?(pipeline|analysis)$/.test(lower)) {
      const msg = await executeClientToolAction({ type: 'run_pipeline', symbol: ctx.activeTicker }, ctx);
      return { reply: msg, route: 'local_action', toolUsed: 'run_pipeline', model: 'Finley Local Router (0 Gemini Calls)', usedFallback: false, fallbackReason: null };
    }
    if (/^(start|begin|run)\s+(live\s+)?debate$/.test(lower)) {
      const msg = await executeClientToolAction({ type: 'start_debate', symbol: ctx.activeTicker }, ctx);
      return { reply: msg, route: 'local_action', toolUsed: 'start_debate', model: 'Finley Local Router (0 Gemini Calls)', usedFallback: false, fallbackReason: null };
    }
    if (/^(export|download)\s+(pdf|pdf report|pdf memo)$/.test(lower)) {
      const msg = await executeClientToolAction({ type: 'export_report', format: 'pdf', symbol: ctx.activeTicker }, ctx);
      return { reply: msg, route: 'local_action', toolUsed: 'export_report', model: 'Finley Local Router (0 Gemini Calls)', usedFallback: false, fallbackReason: null };
    }
    if (/^(export|download)\s+(html|html report|html memo)$/.test(lower)) {
      const msg = await executeClientToolAction({ type: 'export_report', format: 'html', symbol: ctx.activeTicker }, ctx);
      return { reply: msg, route: 'local_action', toolUsed: 'export_report', model: 'Finley Local Router (0 Gemini Calls)', usedFallback: false, fallbackReason: null };
    }
    if (/^(export|download)\s+(report|memo|markdown)$/.test(lower)) {
      const msg = await executeClientToolAction({ type: 'export_report', format: 'markdown', symbol: ctx.activeTicker }, ctx);
      return { reply: msg, route: 'local_action', toolUsed: 'export_report', model: 'Finley Local Router (0 Gemini Calls)', usedFallback: false, fallbackReason: null };
    }
    if (/^(check connection|check backend|backend status|server status)$/.test(lower)) {
      const health = await ctx.checkBackendHealth(false);
      return {
        reply: health.ok
          ? `Backend live bridge is online (${health.latency}ms latency, model: ${health.geminiModel || ctx.geminiModel}).`
          : 'Backend is currently offline. Running safely in local fallback mode.',
        route: 'local_health',
        toolUsed: 'check_backend_health',
        model: 'Finley Local Router (0 Gemini Calls)',
        usedFallback: false,
        fallbackReason: null,
      };
    }
    if (/^(simulate\s+)?(price\s+shock|market\s+shock|trigger\s+alert)$/.test(lower)) {
      const msg = await executeClientToolAction({ type: 'watcher_action', action: 'simulate_shock', symbol: ctx.activeTicker }, ctx);
      return { reply: msg, route: 'local_action', toolUsed: 'watcher_action', model: 'Finley Local Router (0 Gemini Calls)', usedFallback: false, fallbackReason: null };
    }
    if (/^(trigger\s+)?(retry loop|contradiction|test retry)$/.test(lower)) {
      ctx.setActiveView('phase1');
      ctx.triggerRetryLoop();
      return {
        reply: 'Opened Phase 1 Verification and triggered the contradiction retry loop. Re-verifying claims against exchange records.',
        route: 'local_action',
        toolUsed: 'trigger_retry_loop',
        model: 'Finley Local Router (0 Gemini Calls)',
        usedFallback: false,
        fallbackReason: null,
      };
    }

    // Direct strict price readout for active asset (0 Gemini calls);
    // conceptual questions like "What is RSI?" or "What is PE ratio?" go to Gemini for full natural explanations!
    if (/^(?:what(?:'s| is)\s+(?:the\s+)?|show\s+(?:the\s+)?|get\s+(?:the\s+)?)(?:live\s+)?price(?:\s+now)?\??$/.test(lower)) {
      return {
        reply: `${ctx.tickerData.name} (${ctx.tickerData.symbol}) is currently trading at ${ctx.tickerData.price} (${ctx.tickerData.change} today).`,
        route: 'local_metric',
        toolUsed: 'read_live_price',
        model: 'Finley Local Router (0 Gemini Calls)',
        usedFallback: false,
        fallbackReason: null,
      };
    }
    if (/^(?:show|get)\s+(?:the\s+)?(?:14[\s-]?day\s+)?rsi\??$/.test(lower)) {
      return {
        reply: `${ctx.tickerData.symbol}'s 14-day RSI is ${ctx.tickerData.rsi} (70+ overbought, below 30 oversold).`,
        route: 'local_metric',
        toolUsed: 'read_rsi',
        model: 'Finley Local Router (0 Gemini Calls)',
        usedFallback: false,
        fallbackReason: null,
      };
    }
  }

  // === 2. OPEN QUESTIONS, OPINIONS, "WHY", MULTI-STEP, FOLLOW-UPS -> UNIFIED BACKEND BRAIN (/api/finley/assist) ===
  try {
    const recentTurns = Array.isArray(ctx.recentHistory)
      ? ctx.recentHistory.slice(-10).map((m) => ({
          sender: m.sender === 'finley' ? 'finley' : 'user',
          text: String(m.text || '').slice(0, 800),
          symbol: m.symbol || m.screenData?.symbol || undefined,
        }))
      : [];

    const res = await fetch(`${ENV.API_BASE_URL}/api/finley/assist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: cleanQuery,
        symbol: ctx.activeTicker,
        lastSymbol: ctx.lastDiscussedSymbol || ctx.activeTicker,
        history: recentTurns,
        apiKey: localStorage.getItem('fincrew_gemini_key') || ENV.GEMINI_API_KEY || null,
      }),
    });

    if (res.status === 429) {
      return {
        reply: `Rate limit reached — please wait a moment before sending another query. Meanwhile, ${ctx.tickerData.symbol} is at ${ctx.tickerData.price} with RSI ${ctx.tickerData.rsi}.`,
        route: 'rate_limited_429',
        toolUsed: null,
        model: 'Rate Limit Guard (HTTP 429)',
        usedFallback: true,
        fallbackReason: 'Backend rate limit exceeded (429)',
        rateLimited: true,
      };
    }

    if (res.ok) {
      const data = await res.json();

      if (data.requiresConfirmation && data.pendingAction) {
        ctx.setPendingConfirmation(data.pendingAction);
      } else if (data.clientAction) {
        const actionMsg = await executeClientToolAction(data.clientAction, ctx);
        if (actionMsg && !data.reply) {
          data.reply = actionMsg;
        }
      }

      if (pausedTourForQuestion && data.reply) {
        data.reply = `${data.reply} (Guided tour paused — say or click "Resume Tour" anytime to continue.)`;
      }

      return { ...data, persistedByServer: true };
    }
  } catch (e) {}

  // === 3. OFFLINE FALLBACK WHEN BACKEND IS UNREACHABLE ===
  const offlineReply = `Backend is currently offline. Using cached snapshot for ${ctx.tickerData.name} (${ctx.tickerData.symbol}): Price ${ctx.tickerData.price} (${ctx.tickerData.change}), 14-day RSI ${ctx.tickerData.rsi}, 50-DMA ${ctx.tickerData.dma50}, and veracity ${ctx.confidenceScore}%.`;
  return {
    reply: pausedTourForQuestion
      ? `${offlineReply} (Guided tour paused — say or click "Resume Tour" anytime to continue.)`
      : offlineReply,
    route: 'client_offline_fallback',
    toolUsed: null,
    model: 'Rule-Based Local Fallback (Backend Offline)',
    usedFallback: true,
    fallbackReason: 'Backend server unreachable',
  };
};
