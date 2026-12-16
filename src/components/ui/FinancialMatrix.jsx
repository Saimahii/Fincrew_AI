import React, { useRef } from 'react';
import { 
  TrendingUp, 
  ShieldCheck, 
  FileText, 
  Download, 
  ExternalLink,
  Activity,
  Layers,
  Sparkles,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import { useFinCrew } from '../../context/FinCrewContext';
import { sound } from '../../utils/soundEffects';
import { SpotlightCard } from './SpotlightCard';
import { exportInvestmentMemoMarkdown, exportInvestmentMemoHTML } from '../../utils/exportReport';

export const FinancialMatrix = () => {
  const { 
    tickerData, 
    activeTicker, 
    confidenceScore,
    bullScore,
    bearScore,
    downloadPdfMemo
  } = useFinCrew();

  const handleExportMD = () => {
    sound.playSuccess();
    exportInvestmentMemoMarkdown(tickerData, confidenceScore, bullScore, bearScore);
  };

  const handleExportHTML = () => {
    sound.playSuccess();
    exportInvestmentMemoHTML(tickerData, confidenceScore, bullScore, bearScore);
  };

  const handleExportPDF = () => {
    sound.playSuccess();
    downloadPdfMemo(activeTicker);
  };

  const matrixScrollRef = useRef(null);

  const scrollMatrixByPage = (direction) => {
    const el = matrixScrollRef.current;
    if (!el) return;
    sound.playBeep(direction > 0 ? 680 : 760);
    el.scrollBy({ top: direction * Math.max(220, el.clientHeight * 0.8), behavior: 'smooth' });
  };

  return (
    <SpotlightCard className="w-full h-[540px] p-5">
      <div className="h-full flex flex-col min-h-0 space-y-3">
      
      {/* Matrix Header */}
      <div className="flex items-center justify-between pb-3 border-b border-zinc-800 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold font-mono text-slate-100 uppercase tracking-wider">
              Financial Matrix & Thesis
            </h3>
            <span className="text-[10px] text-zinc-400 font-mono">
              Target: <strong className="text-amber-300">{activeTicker}</strong> ({tickerData.name})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleExportPDF}
            title="Download Institutional PDF Executive Memo (Backend fpdf2)"
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 transition-all shadow-md"
          >
            <Download className="w-3 h-3 text-emerald-400" />
            <span>.PDF</span>
          </button>
          <button
            onClick={handleExportHTML}
            title="Export print-ready HTML/PDF Executive Memo"
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-slate-200 transition-all shadow-md"
          >
            <FileText className="w-3 h-3 text-amber-400" />
            <span>Memo</span>
          </button>
          <button
            onClick={handleExportMD}
            title="Export Markdown Research Report"
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-mono font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 transition-all shadow-md"
          >
            <Download className="w-3 h-3 text-amber-400" />
            <span>.MD</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-3 shrink-0">
        <div className="p-3 rounded-xl bg-black/60 border border-zinc-800 space-y-1">
          <span className="text-[10px] text-zinc-400 font-mono block">Quantitative Score</span>
          <div className="flex items-center justify-between">
            <span className="text-sm font-extrabold font-mono text-amber-300">{confidenceScore}%</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
        </div>

        <div className="p-3 rounded-xl bg-black/60 border border-zinc-800 space-y-1">
          <span className="text-[10px] text-zinc-400 font-mono block">Bull/Bear Consensus</span>
          <div className="flex items-center justify-between text-xs font-mono font-bold">
            <span className="text-emerald-400">{bullScore}% Bull</span>
            <span className="text-rose-400">{bearScore}% Bear</span>
          </div>
        </div>
      </div>

      {/* Scrollable Thesis & Verified Ground Truth Records */}
      <div
        ref={matrixScrollRef}
        tabIndex={0}
        aria-label="Financial Matrix Thesis and Verified Records"
        className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1.5 select-text focus:outline-none"
      >
        {/* Verified Balanced Thesis Synthesis */}
        <div className="p-3.5 rounded-xl bg-black/70 border border-amber-500/20 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-300">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
            <span>Report Writer Synthesized Thesis</span>
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed font-sans select-text">
            {tickerData.thesis}
          </p>
        </div>

        {/* Verified Data Sources & Claims */}
        <div className="space-y-2">
          <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
            Live Verified Ground Truth Records
          </span>

          {tickerData.headlines && tickerData.headlines.map((news, i) => (
            <div key={i} className="p-2.5 rounded-xl bg-black/60 border border-zinc-800 text-xs font-sans text-zinc-300 space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-amber-300/80">
                <span>Source: Google News RSS #{i + 1}</span>
                <span className="text-emerald-400">Verified</span>
              </div>
              <p className="text-zinc-300 leading-relaxed">{news}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Page Up / Page Down Controls */}
      <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-500 shrink-0">
        <span>Records: <strong className="text-amber-300">{tickerData.headlines?.length || 0}</strong></span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => scrollMatrixByPage(-1)}
            title="Page Up"
            className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-amber-300 transition-all"
          >
            <ChevronUp className="w-3 h-3" />
            <span>Up</span>
          </button>
          <button
            type="button"
            onClick={() => scrollMatrixByPage(1)}
            title="Page Down"
            className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-amber-300 transition-all"
          >
            <ChevronDown className="w-3 h-3" />
            <span>Down</span>
          </button>
        </div>
      </div>

      </div>
    </SpotlightCard>
  );
};
