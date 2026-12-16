import React, { useState, useMemo, useRef } from 'react';
import {
  Briefcase,
  TrendingUp,
  ShieldCheck,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  History,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';
import { SpotlightCard } from '../ui/SpotlightCard';

export const PaperTradingView = () => {
  const {
    activeTicker,
    setActiveTicker,
    tickerData,
    tickerStore,
    confidenceScore,
    paperPortfolio,
    executePaperTrade,
    resetPaperPortfolio,
    parsePriceNumber
  } = useFinCrew();

  const [orderSide, setOrderSide] = useState('BUY');
  const [quantity, setQuantity] = useState(5);
  const [feedback, setFeedback] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const unitPrice = parsePriceNumber(tickerData.price);
  const isINR = String(tickerData.price || '').includes('₹');
  const currency = isINR ? '₹' : '$';
  const availableCash = isINR ? paperPortfolio.cashINR : paperPortfolio.cashUSD;
  const orderTotal = unitPrice * (Number(quantity) || 0);
  const currentHolding = paperPortfolio.holdings[activeTicker];

  // Calculate live holdings valuation & unrealized P&L
  const enrichedHoldings = useMemo(() => {
    return Object.values(paperPortfolio.holdings).map((pos) => {
      const liveAsset = tickerStore[pos.symbol];
      const livePrice = liveAsset ? parsePriceNumber(liveAsset.price) : pos.avgPrice;
      const marketValue = livePrice * pos.qty;
      const costBasis = pos.avgPrice * pos.qty;
      const unrealizedPnL = marketValue - costBasis;
      const unrealizedPct = costBasis > 0 ? (unrealizedPnL / costBasis) * 100 : 0;

      return {
        ...pos,
        livePrice,
        marketValue,
        unrealizedPnL,
        unrealizedPct
      };
    });
  }, [paperPortfolio.holdings, tickerStore, parsePriceNumber]);

  const portfolioSummary = useMemo(() => {
    let usdEquity = 0;
    let usdPnL = 0;
    let inrEquity = 0;
    let inrPnL = 0;

    enrichedHoldings.forEach((h) => {
      if (h.currency === '₹') {
        inrEquity += h.marketValue;
        inrPnL += h.unrealizedPnL;
      } else {
        usdEquity += h.marketValue;
        usdPnL += h.unrealizedPnL;
      }
    });

    return { usdEquity, usdPnL, inrEquity, inrPnL };
  }, [enrichedHoldings]);

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const res = await executePaperTrade(orderSide, quantity, activeTicker);
      setFeedback(res);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const quickPresets = ['NIFTY', 'RELIANCE', 'NVDA', 'TSLA', 'AAPL', 'BTC'];

  return (
    <div className="w-full space-y-6 select-text">

      {/* Top Header */}
      <SpotlightCard className="p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-extrabold font-mono text-slate-100">
                Simulated Paper Trading &amp; Portfolio Execution Terminal
              </h2>
              <p className="text-xs text-zinc-400 font-sans mt-0.5">
                Stress-test FinCrew AI theses with zero capital risk using verified live market quotes &amp; real-time P&amp;L tracking.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-mono transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Virtual Wallet</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    resetPaperPortfolio();
                    setConfirmReset(false);
                    setFeedback({ ok: true, message: 'Virtual wallets reset to $100,000 USD & ₹10,00,000 INR.' });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono font-bold transition-all"
                >
                  Confirm Reset
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-mono"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </SpotlightCard>

      {/* Portfolio KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SpotlightCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>USD Virtual Cash</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-extrabold font-mono text-slate-100">
            ${paperPortfolio.cashUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <span className="text-[10px] font-mono text-zinc-500">
            Equity Held: ${portfolioSummary.usdEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </SpotlightCard>

        <SpotlightCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>INR Virtual Cash (NSE)</span>
            <Wallet className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-lg font-extrabold font-mono text-slate-100">
            ₹{paperPortfolio.cashINR.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <span className="text-[10px] font-mono text-zinc-500">
            Equity Held: ₹{portfolioSummary.inrEquity.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </SpotlightCard>

        <SpotlightCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>Open Positions</span>
            <Briefcase className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-lg font-extrabold font-mono text-cyan-300">
            {enrichedHoldings.length} Assets
          </div>
          <span className="text-[10px] font-mono text-zinc-500">
            Total Executions: {paperPortfolio.tradeHistory.length}
          </span>
        </SpotlightCard>

        <SpotlightCard className="p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>Unrealized P&amp;L</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-sm font-extrabold font-mono space-y-0.5">
            <div className={portfolioSummary.usdPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              USD: {portfolioSummary.usdPnL >= 0 ? '+' : ''}${portfolioSummary.usdPnL.toFixed(2)}
            </div>
            <div className={portfolioSummary.inrPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              INR: {portfolioSummary.inrPnL >= 0 ? '+' : ''}₹{portfolioSummary.inrPnL.toFixed(2)}
            </div>
          </div>
        </SpotlightCard>
      </div>

      {/* Main Split: Order Execution Ticket (Left) + Portfolio Holdings (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* Left: Interactive Order Ticket */}
        <SpotlightCard className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
            <div>
              <h3 className="text-xs font-bold font-mono text-amber-300 uppercase tracking-wider">
                Simulated Order Ticket
              </h3>
              <p className="text-sm font-extrabold font-mono text-slate-100 mt-0.5">
                {tickerData.symbol} — {tickerData.price}{' '}
                <span className={String(tickerData.change).startsWith('-') ? 'text-rose-400 text-xs' : 'text-emerald-400 text-xs'}>
                  ({tickerData.change})
                </span>
              </p>
            </div>
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
              <ShieldCheck className="w-3 h-3" />
              <span>{confidenceScore}% Verified</span>
            </div>
          </div>

          {/* Quick Asset Selector */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {quickPresets.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => {
                  sound.playBeep(750);
                  setActiveTicker(sym);
                  setFeedback(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-all ${
                  activeTicker === sym
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-zinc-900 text-zinc-400 hover:text-amber-200 border border-zinc-800'
                }`}
              >
                {sym}
              </button>
            ))}
          </div>

          {/* BUY / SELL Side Toggle */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-black/80 border border-zinc-800 font-mono text-xs">
            <button
              type="button"
              onClick={() => {
                sound.playBeep(820);
                setOrderSide('BUY');
              }}
              className={`py-2 rounded-lg font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                orderSide === 'BUY'
                  ? 'bg-emerald-500 text-slate-950 shadow-lg'
                  : 'text-zinc-400 hover:text-emerald-300'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>BUY / LONG</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playBeep(620);
                setOrderSide('SELL');
              }}
              className={`py-2 rounded-lg font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                orderSide === 'SELL'
                  ? 'bg-rose-500 text-white shadow-lg'
                  : 'text-zinc-400 hover:text-rose-300'
              }`}
            >
              <ArrowDownRight className="w-4 h-4" />
              <span>SELL / EXIT</span>
            </button>
          </div>

          <form onSubmit={handleOrderSubmit} className="space-y-4">
            {/* Quantity Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <label className="text-zinc-400">Order Quantity (Units)</label>
                <span className="text-zinc-500">
                  Held: <strong className="text-slate-200">{currentHolding ? currentHolding.qty : 0}</strong>
                </span>
              </div>
              <input
                type="number"
                min="0.1"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 focus:border-amber-400 text-sm font-mono text-slate-100 focus:outline-none"
              />
              <div className="flex items-center gap-1.5">
                {[1, 5, 10, 25].map((presetQty) => (
                  <button
                    key={presetQty}
                    type="button"
                    onClick={() => setQuantity(presetQty)}
                    className="flex-1 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-mono text-zinc-300"
                  >
                    {presetQty}x
                  </button>
                ))}
              </div>
            </div>

            {/* Order Summary Readout */}
            <div className="p-3.5 rounded-xl bg-black/70 border border-zinc-800 space-y-1.5 text-xs font-mono">
              <div className="flex justify-between text-zinc-400">
                <span>Execution Price (Live)</span>
                <span className="text-slate-200">{tickerData.price}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>14-Day RSI Signal</span>
                <span className="text-blue-300">{tickerData.rsi}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Available {isINR ? 'INR' : 'USD'} Cash</span>
                <span className="text-amber-300">
                  {currency}{availableCash.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="pt-2 border-t border-zinc-800 flex justify-between font-bold text-sm">
                <span className="text-slate-200">Estimated Total</span>
                <span className="text-amber-300">
                  {currency}{orderTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full py-3 rounded-xl font-extrabold font-mono text-xs tracking-wider transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed ${
                orderSide === 'BUY'
                  ? 'bg-gradient-to-r from-emerald-400 to-emerald-600 text-slate-950 hover:from-emerald-300 hover:to-emerald-500'
                  : 'bg-gradient-to-r from-rose-500 to-rose-700 text-white hover:from-rose-400 hover:to-rose-600'
              }`}
            >
              {isSubmitting
                ? `EXECUTING ${orderSide}...`
                : `EXECUTE SIMULATED ${orderSide} (${quantity || 0} ${tickerData.symbol})`}
            </button>
          </form>

          {feedback && (
            <div className={`p-3 rounded-xl border text-xs font-mono flex items-start gap-2 ${
              feedback.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}>
              {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{feedback.message}</span>
            </div>
          )}

          <p className="text-[10px] font-mono text-zinc-500 text-center">
            Tip: Say "Hey Finley, buy 5 shares" or "sell 2 shares" to trade hands-free!
          </p>
        </SpotlightCard>

        {/* Right: Active Holdings & Execution Ledger */}
        <div className="lg:col-span-7 space-y-6">

          {/* Active Holdings */}
          <SpotlightCard className="p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-xs font-bold font-mono text-slate-100 uppercase tracking-wider">
                Active Simulated Holdings
              </h3>
              <span className="text-[11px] font-mono text-zinc-400">
                Marked-to-Market Live
              </span>
            </div>

            {enrichedHoldings.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Briefcase className="w-8 h-8 text-zinc-700 mx-auto" />
                <p className="text-xs font-mono text-zinc-400">
                  No open positions yet. Execute a simulated BUY order on the left or say "Hey Finley, buy 5 shares".
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-400 text-[10px] uppercase">
                      <th className="pb-2">Asset</th>
                      <th className="pb-2 text-right">Qty</th>
                      <th className="pb-2 text-right">Avg Cost</th>
                      <th className="pb-2 text-right">Live Price</th>
                      <th className="pb-2 text-right">Unrealized P&amp;L</th>
                      <th className="pb-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {enrichedHoldings.map((pos) => (
                      <tr key={pos.symbol} className="hover:bg-zinc-900/50 transition-colors">
                        <td className="py-3">
                          <button
                            onClick={() => setActiveTicker(pos.symbol)}
                            className="font-bold text-amber-300 hover:underline text-left"
                          >
                            {pos.symbol}
                          </button>
                        </td>
                        <td className="py-3 text-right text-slate-200">{pos.qty}</td>
                        <td className="py-3 text-right text-zinc-400">
                          {pos.currency}{pos.avgPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 text-right text-slate-200">
                          {pos.currency}{pos.livePrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className={`py-3 text-right font-bold ${pos.unrealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {pos.unrealizedPnL >= 0 ? '+' : ''}{pos.currency}{pos.unrealizedPnL.toFixed(2)} ({pos.unrealizedPct.toFixed(2)}%)
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={async () => {
                              const res = await executePaperTrade('SELL', pos.qty, pos.symbol);
                              setFeedback(res);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 text-[10px] font-bold"
                          >
                            Close All
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SpotlightCard>

          {/* Trade Execution History */}
          <SpotlightCard className="p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-zinc-800">
              <History className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs font-bold font-mono text-slate-100 uppercase tracking-wider">
                Recent Execution Ledger
              </h3>
            </div>

            {paperPortfolio.tradeHistory.length === 0 ? (
              <p className="text-xs font-mono text-zinc-500 py-4 text-center">
                No executed simulated orders recorded in this session.
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {paperPortfolio.tradeHistory.map((tr) => (
                  <div
                    key={tr.id}
                    className="p-2.5 rounded-xl bg-black/60 border border-zinc-800/80 flex items-center justify-between text-xs font-mono"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                        tr.side === 'BUY'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      }`}>
                        {tr.side}
                      </span>
                      <span className="font-bold text-slate-100">{tr.qty} × {tr.symbol}</span>
                      <span className="text-zinc-400">@ {tr.currency}{tr.price.toFixed(2)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-amber-200 font-bold">
                        {tr.currency}{tr.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <span className="text-[10px] text-zinc-500 block">{tr.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SpotlightCard>

        </div>
      </div>

    </div>
  );
};
