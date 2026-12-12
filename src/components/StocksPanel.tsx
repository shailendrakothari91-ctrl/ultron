import React, { useState } from "react";
import { Plus, RefreshCw, TrendingDown, TrendingUp, X } from "lucide-react";
import type { StockQuote } from "../types";

interface StocksPanelProps {
  quotes: StockQuote[];
  onRefresh: () => Promise<void>;
  onAddSymbol: (symbol: string) => Promise<void>;
  onRemoveSymbol: (symbol: string) => Promise<void>;
}

const Sparkline: React.FC<{ data: number[]; positive: boolean }> = ({ data, positive }) => {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const w = 78;
  const h = 26;
  const pts = data
    .map((val, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((val - min) / span) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        fill="none"
        stroke={positive ? "#34d399" : "#fb7185"}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};

export const StocksPanel: React.FC<StocksPanelProps> = ({
  quotes,
  onRefresh,
  onAddSymbol,
  onRemoveSymbol,
}) => {
  const [symbolInput, setSymbolInput] = useState("");
  const [loading, setLoading] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbolInput.trim()) return;
    setLoading(true);
    try {
      await onAddSymbol(symbolInput.trim().toUpperCase());
      setSymbolInput("");
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await onRefresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex gap-2">
        <form onSubmit={handleAdd} className="flex flex-1 gap-2">
          <input
            type="text"
            value={symbolInput}
            onChange={(e) => setSymbolInput(e.target.value.toUpperCase())}
            placeholder="Add ticker (NVDA, BTC-USD)..."
            className="flex-1 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-xs font-mono-tech uppercase text-slate-100 placeholder:normal-case placeholder:font-sans placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-xl bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/40 hover:bg-amber-500/30"
          >
            <Plus className="h-3.5 w-3.5" /> Track
          </button>
        </form>
        <button
          onClick={handleRefresh}
          disabled={loading}
          className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 hover:bg-white/10"
          title="Refresh live quotes"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
        {quotes.map((q) => {
          const pos = (q.change ?? 0) >= 0;
          return (
            <div
              key={q.symbol}
              className="group flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-slate-900/55 px-3 py-2.5 transition hover:border-amber-500/30"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-display text-xs font-bold tracking-wider text-white">
                    {q.symbol}
                  </span>
                  {q.marketState && (
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] font-mono-tech text-slate-400">
                      {q.marketState}
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] text-slate-400">{q.name}</p>
              </div>

              <Sparkline data={q.sparkline} positive={pos} />

              <div className="text-right">
                {q.price !== null ? (
                  <>
                    <p className="font-mono-tech text-xs font-semibold text-white">
                      ${q.price.toFixed(2)}
                    </p>
                    <p
                      className={`inline-flex items-center gap-0.5 font-mono-tech text-[11px] ${
                        pos ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {pos ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      {pos ? "+" : ""}
                      {(q.changePercent ?? 0).toFixed(2)}%
                    </p>
                  </>
                ) : (
                  <p className="text-[11px] text-rose-400">{q.error || "Unavailable"}</p>
                )}
              </div>

              <button
                onClick={() => onRemoveSymbol(q.symbol)}
                className="rounded p-1 text-slate-500 opacity-0 transition hover:text-rose-400 group-hover:opacity-100"
                title="Remove from watchlist"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
