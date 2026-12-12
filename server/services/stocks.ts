import { db } from "../db.js";

export interface StockQuote {
  symbol: string;
  name: string;
  price: number | null;
  previousClose: number | null;
  change: number | null;
  changePercent: number | null;
  currency: string;
  exchange: string;
  sparkline: number[];
  marketState?: string;
  error?: string;
  fetchedAt: string;
}

interface CacheEntry {
  quote: StockQuote;
  expiresAt: number;
}

const quoteCache = new Map<string, CacheEntry>();

export async function getStockQuote(rawSymbol: string): Promise<StockQuote> {
  const symbol = rawSymbol.trim().toUpperCase();
  const cached = quoteCache.get(symbol);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.quote;
  }

  const nowIso = new Date().toISOString();
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?interval=1h&range=5d`;
    const resp = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(7000),
    });

    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }

    const json = (await resp.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            symbol?: string;
            shortName?: string;
            longName?: string;
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            currency?: string;
            exchangeName?: string;
            marketState?: string;
          };
          indicators?: {
            quote?: Array<{ close?: Array<number | null> }>;
          };
        }>;
        error?: { description?: string };
      };
    };

    const result = json.chart?.result?.[0];
    if (!result?.meta) {
      throw new Error(json.chart?.error?.description || "Symbol not found");
    }

    const meta = result.meta;
    const rawCloses = result.indicators?.quote?.[0]?.close ?? [];
    const sparkline = rawCloses
      .filter((n): n is number => typeof n === "number" && Number.isFinite(n))
      .slice(-28);

    const price =
      typeof meta.regularMarketPrice === "number"
        ? meta.regularMarketPrice
        : sparkline[sparkline.length - 1] ?? null;
    const prev =
      typeof meta.chartPreviousClose === "number"
        ? meta.chartPreviousClose
        : typeof meta.previousClose === "number"
          ? meta.previousClose
          : null;

    const change = price !== null && prev !== null ? price - prev : null;
    const changePercent =
      change !== null && prev !== null && prev !== 0 ? (change / prev) * 100 : null;

    const quote: StockQuote = {
      symbol: meta.symbol || symbol,
      name: meta.shortName || meta.longName || symbol,
      price,
      previousClose: prev,
      change,
      changePercent,
      currency: meta.currency || "USD",
      exchange: meta.exchangeName || "",
      sparkline,
      marketState: meta.marketState,
      fetchedAt: nowIso,
    };

    quoteCache.set(symbol, { quote, expiresAt: Date.now() + 30_000 });
    return quote;
  } catch (err) {
    return {
      symbol,
      name: symbol,
      price: null,
      previousClose: null,
      change: null,
      changePercent: null,
      currency: "USD",
      exchange: "",
      sparkline: [],
      error: err instanceof Error ? err.message : "Failed to fetch live quote",
      fetchedAt: nowIso,
    };
  }
}

export async function getWatchlistQuotes(): Promise<StockQuote[]> {
  const rows = db
    .prepare("SELECT symbol FROM watchlist ORDER BY added_at ASC")
    .all() as Array<{ symbol: string }>;
  const symbols = rows.map((r) => r.symbol);
  return Promise.all(symbols.map((s) => getStockQuote(s)));
}

export async function addToWatchlist(rawSymbol: string): Promise<StockQuote> {
  const symbol = rawSymbol.trim().toUpperCase();
  const quote = await getStockQuote(symbol);
  db.prepare(
    "INSERT INTO watchlist (symbol, name, added_at) VALUES (?, ?, ?) ON CONFLICT(symbol) DO UPDATE SET name = excluded.name"
  ).run(symbol, quote.name || symbol, new Date().toISOString());
  return quote;
}

export function removeFromWatchlist(rawSymbol: string): boolean {
  const symbol = rawSymbol.trim().toUpperCase();
  return db.prepare("DELETE FROM watchlist WHERE symbol = ?").run(symbol).changes > 0;
}
