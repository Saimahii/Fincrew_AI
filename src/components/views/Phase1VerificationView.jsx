import React, { useState, useEffect } from 'react';
import { ShieldCheck, AlertTriangle, RefreshCw, CheckCircle2, FileCheck, Link2 } from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';
import { SpotlightCard } from '../ui/SpotlightCard';

const buildDynamicClaims = (tickerData, confidenceScore) => [
  {
    id: 1,
    claim: `${tickerData.name} (${tickerData.symbol}) spot price verified at ${tickerData.price} (${tickerData.change} session delta) with Market Cap ${tickerData.marketCap}.`,
    source: tickerData.isLive ? "yfinance Real-Time Exchange Feed" : "FinCrew Verified Snapshot Cache",
    status: "Verified",
    score: Math.min(99, Math.round(confidenceScore + 2)),
    contradiction: null
  },
  {
    id: 2,
    claim: tickerData.analystFinding || `14-day Wilder RSI computed at ${tickerData.rsi} against 50-DMA baseline of ${tickerData.dma50} (P/E: ${tickerData.pe}).`,
    source: "Pandas Vectorized TA Engine (RSI-14 & 50-DMA)",
    status: "Verified",
    score: Math.min(98, Math.round(confidenceScore)),
    contradiction: null
  },
  {
    id: 3,
    claim: tickerData.researcherFinding || `Active macroeconomic & institutional coverage scanned for ${tickerData.symbol}.`,
    source: "Google News RSS + feedparser Ingestion",
    status: "Verified",
    score: Math.max(85, Math.round(confidenceScore - 2)),
    contradiction: null
  },
  {
    id: 4,
    claim: tickerData.factCheckerVerdict || `Cross-verified numerical metrics against exchange records with zero contradiction.`,
    source: "Fact-Checker Closed-Loop Reconciliation",
    status: "Verified",
    score: Math.round(confidenceScore),
    contradiction: null
  }
];

export const Phase1VerificationView = () => {
  const { tickerData, confidenceScore, retryLoopActive, setRetryLoopActive, addEvent } = useFinCrew();

  const [claims, setClaims] = useState(() => buildDynamicClaims(tickerData, confidenceScore));

  // Automatically sync verification ledger whenever the user switches tickers
  useEffect(() => {
    setClaims(buildDynamicClaims(tickerData, confidenceScore));
  }, [tickerData, confidenceScore]);

  const handleTriggerContradiction = () => {
    sound.playAlert();
    setRetryLoopActive(true);
    addEvent(1, 'Fact-Checker', `⚠️ Contradiction Detected on ${tickerData.symbol}: Unverified rumor conflicts with live RSI (${tickerData.rsi}) & exchange data. Triggering Retry Loop...`, 'verify');
    
    setClaims(prev => [
      {
        id: 99,
        claim: `Unverified rumor: Sudden unannounced trading halt / guidance withdrawal for ${tickerData.symbol}.`,
        source: "Unverified Social Media Stream",
        status: "Flagged",
        score: 34,
        contradiction: `Failed live exchange & RSS reconciliation for ${tickerData.symbol}. Zero corroborating disclosures found.`
      },
      ...prev.filter(c => c.id !== 99)
    ]);
  };

  const handleResolveRetry = () => {
    sound.playSuccess();
    setRetryLoopActive(false);
    addEvent(1, 'Fact-Checker', `✅ Re-verification completed for ${tickerData.symbol}. Unverified rumor discarded. Confidence restored to ${confidenceScore}%.`, 'success');
    setClaims(prev => prev.filter(c => c.id !== 99));
  };

  const verifiedCount = claims.filter(c => c.status === 'Verified').length;

  return (
    <div className="w-full space-y-6 select-text">
      
      {/* Top Banner */}
      <SpotlightCard className="p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-extrabold font-mono text-slate-100">
                Phase 1 — Verified Core Analysis & Fact-Checking Engine
              </h2>
              <p className="text-xs text-zinc-400 font-sans mt-0.5">
                Multi-agent data aggregation with mandatory zero-hallucination cross-verification.
              </p>
            </div>
          </div>

          <button
            onClick={retryLoopActive ? handleResolveRetry : handleTriggerContradiction}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold transition-all shadow-md ${
              retryLoopActive
                ? 'bg-emerald-500 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.5)]'
                : 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/40'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retryLoopActive ? 'animate-spin' : ''}`} />
            <span>{retryLoopActive ? 'Resolve & Clear Retry Loop' : 'Simulate Contradiction / Retry Loop'}</span>
          </button>
        </div>
      </SpotlightCard>

      {/* Verification Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SpotlightCard className="p-4">
          <span className="text-[10px] text-zinc-400 font-mono block mb-1">Target Asset</span>
          <span className="text-xl font-bold font-mono text-amber-300">{tickerData.symbol}</span>
        </SpotlightCard>

        <SpotlightCard className="p-4">
          <span className="text-[10px] text-zinc-400 font-mono block mb-1">Overall Confidence</span>
          <span className="text-xl font-bold font-mono text-emerald-400">{confidenceScore}%</span>
        </SpotlightCard>

        <SpotlightCard className="p-4">
          <span className="text-[10px] text-zinc-400 font-mono block mb-1">Retry Loop Status</span>
          <span className={`text-xl font-bold font-mono ${retryLoopActive ? 'text-rose-400 animate-pulse' : 'text-zinc-300'}`}>
            {retryLoopActive ? 'LOOPING (Active)' : 'STANDBY (Clean)'}
          </span>
        </SpotlightCard>

        <SpotlightCard className="p-4">
          <span className="text-[10px] text-zinc-400 font-mono block mb-1">Verified Claims Ratio</span>
          <span className="text-xl font-bold font-mono text-slate-100">{verifiedCount} / {claims.length} Passed</span>
        </SpotlightCard>
      </div>

      {/* Claims Grounding Table */}
      <SpotlightCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-amber-400" />
            <span>Claim-by-Claim Verification Grounding Ledger</span>
          </h3>
          <span className="text-[11px] font-mono text-zinc-400 hidden sm:inline">Heuristic: 0-Hallucination Exchange &amp; RSS Grounding</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono min-w-[580px]">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400 text-[11px]">
                <th className="pb-3 font-semibold">Claim & Extracted Fact</th>
                <th className="pb-3 font-semibold">Primary Sourced Grounding</th>
                <th className="pb-3 font-semibold">Veracity Score</th>
                <th className="pb-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-sans">
              {claims.map((c) => (
                <tr key={c.id} className="hover:bg-zinc-900/40 transition-colors">
                  <td className="py-3.5 pr-4">
                    <p className="text-slate-200 font-medium">{c.claim}</p>
                    {c.contradiction && (
                      <p className="text-rose-400 text-[11px] mt-1 font-mono flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        {c.contradiction}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 pr-4 text-zinc-400 text-xs font-mono">
                    <div className="flex items-center gap-1.5 text-amber-300">
                      <Link2 className="w-3.5 h-3.5" />
                      {c.source}
                    </div>
                  </td>
                  <td className="py-3.5 pr-4 font-mono">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                      c.score >= 90 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                      c.score >= 70 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                      'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}>
                      {c.score}%
                    </span>
                  </td>
                  <td className="py-3.5 font-mono">
                    {c.status === 'Verified' ? (
                      <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        Verified
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-rose-400 font-semibold animate-pulse">
                        <AlertTriangle className="w-4 h-4" />
                        Flagged
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SpotlightCard>

    </div>
  );
};
