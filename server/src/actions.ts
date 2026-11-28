// FutureSol Bot — exhaustive strategy search for futures-style trading
// across a selectable asset catalog (SOL, ETH, BTC, DOGE, XRP, PEPE,
// SUI, NEAR, TRX, XAUUSD — spot gold, represented by tokenized
// gold PAXG for archive data — and HYPE, the Hyperliquid token, whose
// history only starts at its December 2024 launch and comes mostly
// from Hyperliquid's own public API; see the COINS catalog note below).
//
// Data: every timeframe covers 2023-01-01 → today for coins listed by
// then; PEPE and SUI were only listed in May 2023, so their data
// legitimately starts then (disclosed in the UI, never padded). HYPE
// did not exist before December 2024, so its windows start at its
// launch (daily/1h) or even later (15m — see the catalog note). Daily
// candles come from the Coinbase Exchange public API (no key). Intraday
// candles (15m scalping, 1h) come from the Binance Vision public archive
// (monthly + daily kline ZIPs per symbol, spot — price-identical to the
// USD pair for backtest purposes) with the most recent tail (current
// month's unpublished days + today) filled from Coinbase; Yahoo
// Finance chart API is the emergency fallback. The user demanded the
// full 2023–2026 range on every timeframe (2026-11-20): the earlier
// intraday windows (~120 days of 15m) were far too short.
//
// Search design (disclosed in the UI — the full cross-product of
// 511 module subsets × per-module parameter variants × exit rules is
// astronomically large, so the search is staged and every stage is
// exhaustive within its scope). The stage scope is IDENTICAL on every
// timeframe (the user asked why scalping had fewer configurations
// than swing; stages B/C no longer narrow on intraday):
//   Stage A — every non-empty subset of the 9 indicator modules with
//             standard parameters (511), plus every parameter-variant
//             combination for all 1- and 2-module subsets.
//   Stage B — for the 30 best module subsets from stage A, every
//             parameter-variant combination (coordinate descent when a
//             subset is too large for a full cross-product).
//   Stage C — for the 20 best entry configurations from A+B, every exit
//             rule in the catalog: signal-flip, exit-to-flat, exit on a
//             designated indicator, and percent take-profit / stop-loss
//             combinations.
// The backtest engine is optimized for ~136k-candle intraday runs:
// combined entry votes are precomputed once per entry configuration,
// per-candle price returns / calendar years are precomputed once per
// run, and non-winner evaluations allocate no equity curve (Sharpe via
// Welford's online variance, per-year returns from year-end equity
// snapshots) — a full 15m search over 2023–2026 evaluates ~2.000
// configurations in roughly half a minute.
// Cross-asset validation (runCrossValidation): one configuration from
// the stored snapshot is replayed exactly as-is on every asset in the
// catalog at the snapshot's timeframe, and each asset is marked
// pass/fail (total return positive, positive in ≥3 of the years that
// asset has data for, and beating that asset's own Buy & Hold). This
// is the overfitting filter the user asked for before any paper stage:
// a configuration that only works on its home asset is most likely a
// lucky draw out of thousands, not an edge.
// Selective mode (runSelective): the user's requested trading style
// (2026-11-20) — at most 3 position entries per day, and ZERO entries
// on a day with no suitable setup is normal and expected. Entries are
// timed on 1h candles, but a position may only open when the DAILY
// regime gate agrees: the previous day's close must show a clear
// trend (close and EMA20 on the same side of EMA50, ADX(14) > 20);
// on unclear days the gate forces flat all day. A per-UTC-day entry
// counter enforces the cap (a flip counts as a new entry; when the
// cap is hit the position goes/stays flat instead). The search scope
// is stage-A entries (all indicator subsets + variants for 1–2 module
// subsets) with the flip exit, then every 1h exit rule for the 10
// best entries — ranked by APR under the gate and cap. Per-day
// statistics (trading days vs flat days vs gate-blocked days, entries
// per day) are stored per configuration, and the winner is also
// replayed WITHOUT the gate/cap so the page can show what the rules
// changed. Backtest only — no paper, no live execution.
// Alternative families (runFamilies): because no directional winner
// survived that filter, two NON-directional families are backtested
// alongside — geometric long GRID trading (harvests oscillation, no
// direction prediction) and cash-and-carry BASIS (delta-neutral
// short perp + spot long harvesting the REAL funding rate from the
// Binance Vision futures funding archive). See the family section
// below for their exact mechanics and assumptions.
// Pencarian Luas / wide search (2026-11-21, separate mode — the
// staged search above is untouched): the user found the staged
// search's stored board structurally starved simple configurations
// (0 single-indicator rows in the stored top 500), so this mode
// enumerates for real: a 120-variant parameter grid across the 9
// modules, FULL Cartesian products for subset sizes 1–4, sizes 5–9
// on a reduced 2-core + legacy-std variant list (deduplicated by
// parameter identity), and 31 exit rules in 6 families (percent
// TP/SL, flip, own-indicator reversal, trailing stops, time limits,
// ATR stops — the indicator/ATR families only where their module is
// in the configuration). One deterministic generator defines
// "planned"; runs execute in resumable chunks with the cursor and
// counters persisted, after a measured calibration chooses
// single-stage vs two-stage (2023–2024 filter, full-window finals).
// Results are stored PER indicator-count category (category 1
// complete; others top 200 with a 40% per-exit-family cap) in
// wide_runs / wide_results — never in the staged search's tables.
// Signals use data up to that day's close; position changes execute at
// the next day's open (no look-ahead). TP/SL are checked intraday on the
// candle's high/low; when both would trigger on the same day the stop
// loss wins (conservative). Costs: taker fee per position-change side
// plus a flat daily funding drag while positioned; both user-adjustable.
//

import {
  defineAction,
  z,
  type ActionsModule,
  type Ctx,
} from "@hatch/space-sdk";
import { privileged } from "@space/privileged";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";

// ---------------------------------------------------------------- candles

type Candle = {
  t: number; // epoch ms, UTC day start
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
};

const DAY_MS = 86_400_000;
const START_MS = Date.UTC(2023, 0, 1);

export type Timeframe = "15m" | "1h" | "1d";

export type CoinId =
  | "SOL"
  | "ETH"
  | "BTC"
  | "DOGE"
  | "XRP"
  | "PEPE"
  | "SUI"
  | "NEAR"
  | "TRX"
  | "XAUUSD"
  | "HYPE";

export type CoinDef = {
  id: CoinId;
  label: string;
  fullName: string;
  binanceSymbol: string;
  coinbaseProduct: string;
  coinbaseListed: boolean; // false when Coinbase Exchange has no such product
  hyperliquid?: boolean; // true only for HYPE: daily from Hyperliquid's own API, intraday from KuCoin
  yahooTicker: string;
  launchDate: string; // first month with real market data in the 2023→ window
  startMs: number;
};

// Coin catalog. Binance symbol is `${id}USDT` and Coinbase/Yahoo are
// `${id}-USD` for every crypto coin here — verified against Binance
// Vision monthly archives (all symbols incl. PEPEUSDT/SUIUSDT from
// 2023-05) and Coinbase Exchange products (PEPE-USD lists later, Dec
// 2024, so its daily path falls back to Yahoo for the full history;
// intraday uses Binance Vision as primary anyway). PEPE and SUI
// launched in May 2023 — startMs is that month, never padded back to
// January. NEAR and TRX (TRON) both have full Binance Vision archives
// from 2023-01 on every timeframe (verified 2026-11-20). NEAR-USD is
// a normal Coinbase product, but TRX-USD does NOT exist on Coinbase
// Exchange (TRON is not listed there — the candles endpoint returns
// 404 NotFound, verified 2026-11-20), so TRX is archive-first on
// every timeframe with no Coinbase tail and Yahoo TRX-USD as its
// fallback.
// XAUUSD is the exception: it is spot gold, not a coin. There is no
// XAUUSDT on Binance spot (archive returns 404, verified 2026-11-20)
// and Yahoo's XAUUSD=X ticker 404s as delisted. Gold is represented
// by PAXG — Paxos tokenized gold, 1 PAXG = 1 troy ounce of physical
// gold, whose market price tracks spot gold (Jan 2023 archive close
// $1.824 vs spot ≈$1.824/oz). PAXGUSDT monthly/daily archives exist
// on Binance Vision from 2023-01 on every timeframe, Coinbase lists
// PAXG-USD (recent candles verified; Jan 2023 returns [] — it listed
// later, so it only ever serves as the fresh tail), and Yahoo GC=F
// (COMEX gold futures, verified 503 daily candles for 2023–2024) is
// the daily fallback.
// HYPE is the second exception: the Hyperliquid token only launched
// on 2024-11-29 (first Hyperliquid daily candle 2024-12-05), so no
// source anywhere has 2023 data for it — its window honestly starts
// at launch and is never padded. Sources verified 2026-11-20:
// Hyperliquid's own public API (POST api.hyperliquid.xyz/info,
// candleSnapshot — no key) returns the FULL daily history (716
// candles, 2024-12-05 → today) but retains only the most recent
// ~5.000 intraday candles (≈208 days of 1h, ≈52 days of 15m;
// historical windows older than that return [] — probed month by
// month), so it serves daily and is only the 1h fallback. Intraday
// (15m + 1h) history back to 2024 comes from KuCoin spot instead:
// KuCoin listed HYPE-USDT on 2024-12-07 (first candle 2024-12-07
// 15:00 UTC; its Dec 2024 closes match Hyperliquid's daily closes)
// and its public candle API serves the full range since listing in
// ≤1.500-candle pages with real volume — probed Dec 2024 → today on
// both intervals. Binance spot only listed HYPEUSDT in September
// 2026 (monthly archives 404 before 2026-09 on every timeframe), so
// the Binance Vision archive (first archived candle 2026-09-24 →
// today, ~5.400 candles) plus the Coinbase tail is the 15m fallback
// — Coinbase listed HYPE-USD in February 2026 (Jan 2026 queries
// return [], Feb 2026 returns candles), which is also why the
// Coinbase-first daily path must be bypassed for HYPE: it would
// silently accept a Feb-2026-truncated history. Yahoo has no HYPE
// ticker (HYPE-USD returns HTTP 404), so HYPE has no Yahoo fallback.
export const COINS: Record<CoinId, CoinDef> = {
  SOL: { id: "SOL", label: "SOL", fullName: "Solana", binanceSymbol: "SOLUSDT", coinbaseProduct: "SOL-USD", coinbaseListed: true, yahooTicker: "SOL-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  ETH: { id: "ETH", label: "ETH", fullName: "Ethereum", binanceSymbol: "ETHUSDT", coinbaseProduct: "ETH-USD", coinbaseListed: true, yahooTicker: "ETH-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  BTC: { id: "BTC", label: "BTC", fullName: "Bitcoin", binanceSymbol: "BTCUSDT", coinbaseProduct: "BTC-USD", coinbaseListed: true, yahooTicker: "BTC-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  DOGE: { id: "DOGE", label: "DOGE", fullName: "Dogecoin", binanceSymbol: "DOGEUSDT", coinbaseProduct: "DOGE-USD", coinbaseListed: true, yahooTicker: "DOGE-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  XRP: { id: "XRP", label: "XRP", fullName: "XRP", binanceSymbol: "XRPUSDT", coinbaseProduct: "XRP-USD", coinbaseListed: true, yahooTicker: "XRP-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  PEPE: { id: "PEPE", label: "PEPE", fullName: "Pepe", binanceSymbol: "PEPEUSDT", coinbaseProduct: "PEPE-USD", coinbaseListed: true, yahooTicker: "PEPE-USD", launchDate: "2023-05-01", startMs: Date.UTC(2023, 4, 1) },
  SUI: { id: "SUI", label: "SUI", fullName: "Sui", binanceSymbol: "SUIUSDT", coinbaseProduct: "SUI-USD", coinbaseListed: true, yahooTicker: "SUI-USD", launchDate: "2023-05-01", startMs: Date.UTC(2023, 4, 1) },
  NEAR: { id: "NEAR", label: "NEAR", fullName: "NEAR Protocol", binanceSymbol: "NEARUSDT", coinbaseProduct: "NEAR-USD", coinbaseListed: true, yahooTicker: "NEAR-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  TRX: { id: "TRX", label: "TRX", fullName: "TRON", binanceSymbol: "TRXUSDT", coinbaseProduct: "TRX-USD", coinbaseListed: false, yahooTicker: "TRX-USD", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  XAUUSD: { id: "XAUUSD", label: "XAUUSD", fullName: "Emas (XAUUSD)", binanceSymbol: "PAXGUSDT", coinbaseProduct: "PAXG-USD", coinbaseListed: true, yahooTicker: "GC=F", launchDate: "2023-01-01", startMs: Date.UTC(2023, 0, 1) },
  HYPE: { id: "HYPE", label: "HYPE", fullName: "Hyperliquid", binanceSymbol: "HYPEUSDT", coinbaseProduct: "HYPE-USD", coinbaseListed: true, hyperliquid: true, yahooTicker: "HYPE-USD", launchDate: "2024-12-01", startMs: Date.UTC(2024, 11, 1) },
};

export const COIN_IDS = Object.keys(COINS) as CoinId[];

export function coinOf(id: string | undefined | null): CoinDef {
  if (id && id in COINS) return COINS[id as CoinId];
  return COINS.SOL;
}

export const TIMEFRAME_META: Record<
  Timeframe,
  { granularitySec: number; candlesPerDay: number; windowDays: number | null }
> = {
  // windowDays is now only the Yahoo-fallback history hint; every
  // timeframe's primary source covers the full 2023→today window.
  "15m": { granularitySec: 900, candlesPerDay: 96, windowDays: 120 },
  "1h": { granularitySec: 3600, candlesPerDay: 24, windowDays: 365 },
  "1d": { granularitySec: 86400, candlesPerDay: 1, windowDays: null },
};

async function fetchCoinbaseRange(
  tf: Timeframe,
  startMs: number,
  endMs: number,
  coin: CoinDef = COINS.SOL,
): Promise<Candle[]> {
  const meta = TIMEFRAME_META[tf];
  const byTime = new Map<number, Candle>();
  let cursor = startMs;
  while (cursor < endMs) {
    // Coinbase returns at most 300 candles per request.
    const end = Math.min(cursor + 299 * meta.granularitySec * 1000, endMs);
    const url =
      `https://api.exchange.coinbase.com/products/${coin.coinbaseProduct}/candles` +
      `?granularity=${meta.granularitySec}&start=${new Date(cursor).toISOString()}&end=${new Date(end).toISOString()}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "FutureSolBot/1.0" },
    });
    if (!res.ok) throw new Error(`Coinbase HTTP ${res.status}`);
    const rows = (await res.json()) as unknown;
    if (!Array.isArray(rows)) throw new Error("Coinbase: unexpected payload");
    for (const r of rows) {
      if (!Array.isArray(r) || r.length < 6) continue;
      const [tSec, low, high, open, close, vol] = r as number[];
      if (
        typeof tSec !== "number" ||
        typeof close !== "number" ||
        close <= 0
      )
        continue;
      byTime.set(tSec * 1000, {
        t: tSec * 1000,
        o: open ?? close,
        h: high ?? close,
        l: low ?? close,
        c: close,
        v: vol ?? 0,
      });
    }
    cursor = end;
  }
  return [...byTime.values()].sort((a, b) => a.t - b.t);
}

// ------------------------------------------------- Binance Vision archive
// Full intraday history 2023→today. Coinbase alone would need ~450
// sequential requests for 15m candles back to 2023; the Binance Vision
// public data archive serves one ZIP per month instead (~46 files).

async function mapPool<I, O>(
  items: I[],
  limit: number,
  fn: (item: I) => Promise<O>,
): Promise<O[]> {
  const out: O[] = new Array(items.length) as O[];
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      for (;;) {
        const idx = next;
        next += 1;
        if (idx >= items.length) return;
        const item = items[idx];
        if (item === undefined) continue;
        out[idx] = await fn(item);
      }
    },
  );
  await Promise.all(workers);
  return out;
}

function parseKlineCsv(text: string, byTime: Map<number, Candle>): void {
  for (const line of text.split("\n")) {
    if (!line) continue;
    const p = line.split(",");
    let t = Number(p[0]);
    if (!Number.isFinite(t) || t <= 0) continue; // skips any header row
    // The archive switched from millisecond to microsecond timestamps
    // in 2025; normalize both to milliseconds.
    if (t > 1e13) t = Math.floor(t / 1000);
    const o = Number(p[1]);
    const h = Number(p[2]);
    const l = Number(p[3]);
    const c = Number(p[4]);
    const v = Number(p[5]);
    if (!(c > 0)) continue;
    byTime.set(t, { t, o: o || c, h: h || c, l: l || c, c, v: v || 0 });
  }
}

// `fetchCsv` resolves one archive URL to its CSV text via the
// privileged host handler (ZIP inflation needs node:zlib, which action
// code may not import); it returns "" for unpublished files.
type FetchCsv = (url: string) => Promise<string>;

async function fetchBinanceVision(
  tf: Timeframe,
  fetchCsv: FetchCsv,
  coin: CoinDef = COINS.SOL,
): Promise<Candle[]> {
  const base = "https://data.binance.vision/data/spot";
  const sym = coin.binanceSymbol;
  const byTime = new Map<number, Candle>();
  const now = new Date();
  const fetchZipInto = async (url: string): Promise<void> => {
    const csv = await fetchCsv(url);
    if (csv) parseKlineCsv(csv, byTime);
  };
  // Monthly archives from the coin's first listed month (2023-01 for
  // most, 2023-05 for PEPE/SUI) through the last complete UTC month.
  const months: string[] = [];
  const startDate = new Date(coin.startMs);
  const monthCur = new Date(
    Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1),
  );
  const currentMonthStart = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    1,
  );
  while (monthCur.getTime() < currentMonthStart) {
    months.push(
      `${monthCur.getUTCFullYear()}-${String(monthCur.getUTCMonth() + 1).padStart(2, "0")}`,
    );
    monthCur.setUTCMonth(monthCur.getUTCMonth() + 1);
  }
  await mapPool(months, 6, (ym) =>
    fetchZipInto(`${base}/monthly/klines/${sym}/${tf}/${sym}-${tf}-${ym}.zip`),
  );
  // Daily archives for the current (incomplete) month, up to yesterday.
  const days: string[] = [];
  const dayCur = new Date(currentMonthStart);
  const todayStart = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  while (dayCur.getTime() < todayStart) {
    days.push(dayCur.toISOString().slice(0, 10));
    dayCur.setUTCDate(dayCur.getUTCDate() + 1);
  }
  await mapPool(days, 6, (d) =>
    fetchZipInto(`${base}/daily/klines/${sym}/${tf}/${sym}-${tf}-${d}.zip`),
  );
  // Coinbase tail from the last archived candle to now — covers any
  // not-yet-published daily files plus today's candles so far.
  // Skipped entirely for assets Coinbase does not list (TRX): the
  // archive's daily files already reach yesterday, and today's
  // partial candle is not needed for a backtest.
  let candles = [...byTime.values()].sort((a, b) => a.t - b.t);
  if (coin.coinbaseListed) {
    const tailFrom = candles.at(-1)?.t ?? coin.startMs;
    try {
      const tail = await fetchCoinbaseRange(tf, tailFrom, Date.now(), coin);
      for (const c of tail) byTime.set(c.t, c);
      candles = [...byTime.values()].sort((a, b) => a.t - b.t);
    } catch {
      // Archive data alone is still a complete-enough history.
    }
  }
  return candles;
}

// Hyperliquid's own public candle API — used only for HYPE, the
// exchange's native token (its deepest, canonical market). One
// candleSnapshot call returns at most ~5.000 candles: the full daily
// history since the token's December 2024 launch fits in one call,
// while 1h/15m are limited to the exchange's most recent ~5.000
// candles (≈208 / ≈52 days) no matter what range is requested.
// Prices and volume arrive as strings; volume is in HYPE.
async function fetchHyperliquid(tf: Timeframe): Promise<Candle[]> {
  const res = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: {
        coin: "HYPE",
        interval: tf,
        startTime: COINS.HYPE.startMs,
        endTime: Date.now(),
      },
    }),
  });
  if (!res.ok) throw new Error(`Hyperliquid HTTP ${res.status}`);
  const data = (await res.json()) as Array<{
    t: number;
    o: string;
    h: string;
    l: string;
    c: string;
    v: string;
  }>;
  const byTime = new Map<number, Candle>();
  for (const k of data) {
    const c = Number(k.c);
    if (!(k.t > 0) || !(c > 0)) continue;
    byTime.set(k.t, {
      t: k.t,
      o: Number(k.o) || c,
      h: Number(k.h) || c,
      l: Number(k.l) || c,
      c,
      v: Number(k.v) || 0,
    });
  }
  return [...byTime.values()].sort((a, b) => a.t - b.t);
}

// KuCoin spot candles — used only for HYPE intraday (15m/1h), the one
// accessible source with HYPE candles back to 2024: KuCoin listed
// HYPE-USDT on 2024-12-07 and its public candle API serves the whole
// range since listing (verified 2026-11-20, Dec 2024 → today on both
// intervals; closes match Hyperliquid's own daily closes). Pages are
// capped at 1.500 candles, so the range is walked in 1.400-candle
// windows (≈49 requests for 15m, ≈13 for 1h) with a small pool. Rows
// arrive newest-first as [timeSec, open, close, high, low, volume,
// turnover] — note close comes before high/low. The API occasionally
// answers a window with a transient empty page, so an empty window
// that lies fully in the past is retried once. A Coinbase tail covers
// the freshest candles, mirroring fetchBinanceVision.
async function fetchKuCoinHype(tf: Timeframe): Promise<Candle[]> {
  const meta = TIMEFRAME_META[tf];
  const type = tf === "15m" ? "15min" : "1hour";
  const windowSec = 1400 * meta.granularitySec;
  const startSec = Math.floor(COINS.HYPE.startMs / 1000);
  const endSec = Math.floor(Date.now() / 1000);
  const windows: Array<[number, number]> = [];
  for (let s = startSec; s < endSec; s += windowSec) {
    windows.push([s, Math.min(s + windowSec, endSec)]);
  }
  const byTime = new Map<number, Candle>();
  const fetchWindow = async ([s, e]: [number, number]): Promise<void> => {
    const url = `https://api.kucoin.com/api/v1/market/candles?type=${type}&symbol=HYPE-USDT&startAt=${s}&endAt=${e}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`KuCoin HTTP ${res.status}`);
      const data = (await res.json()) as { data?: string[][] };
      const rows = data.data ?? [];
      for (const r of rows) {
        const tSec = Number(r[0]);
        const o = Number(r[1]);
        const c = Number(r[2]);
        const h = Number(r[3]);
        const l = Number(r[4]);
        const v = Number(r[5]);
        if (!(tSec > 0) || !(c > 0)) continue;
        const t = tSec * 1000;
        byTime.set(t, {
          t,
          o: o || c,
          h: h || c,
          l: l || c,
          c,
          v: v || 0,
        });
      }
      // A past window with no rows is either the pre-listing days of
      // December 2024 (genuinely empty — retrying changes nothing but
      // is harmless) or a transient empty page; retry once, then move
      // on. The acceptance floors in fetchCandles guard the result.
      if (rows.length > 0 || e > endSec - meta.granularitySec) return;
    }
  };
  await mapPool(windows, 4, fetchWindow);
  let candles = [...byTime.values()].sort((a, b) => a.t - b.t);
  const tailFrom = candles.at(-1)?.t ?? COINS.HYPE.startMs;
  try {
    const tail = await fetchCoinbaseRange(tf, tailFrom, Date.now(), COINS.HYPE);
    for (const c of tail) byTime.set(c.t, c);
    candles = [...byTime.values()].sort((a, b) => a.t - b.t);
  } catch {
    // KuCoin data alone already reaches the current candle.
  }
  return candles;
}

// Fetch Binance Futures XAUUSDT klines (available from Dec 2025 onward)
// so XAUUSD uses real XAUUSDT perpetual data for the recent ~1 year
// while PAXGUSDT fills 2023–Nov 2025.
async function fetchBinanceFuturesXauUsdt(tf: Timeframe): Promise<Candle[]> {
  const meta = TIMEFRAME_META[tf];
  const stepMs = meta.granularitySec * 1000;
  const startMs = Date.UTC(2025, 11, 1);
  const nowMs = Date.now();
  const span = 1500 * stepMs;
  const windows: number[] = [];
  for (let s = startMs; s < nowMs; s += span) windows.push(s);

  const byTime = new Map<number, Candle>();
  await mapPool(windows, 4, async (s) => {
    const endMs = Math.min(nowMs, s + span - 1);
    const url = `https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=${tf}&startTime=${s}&endTime=${endMs}&limit=1500`;
    const res = await fetch(url, { headers: { "User-Agent": "FutureSolBot/1.0" } });
    if (!res.ok) throw new Error(`Binance Futures HTTP ${res.status}`);
    const rows = (await res.json()) as unknown[][];
    if (!Array.isArray(rows)) return;
    for (const r of rows) {
      const t = Number(r[0]);
      const o = Number(r[1]);
      const h = Number(r[2]);
      const l = Number(r[3]);
      const c = Number(r[4]);
      const v = Number(r[5]);
      if (
        Number.isFinite(t) &&
        Number.isFinite(o) &&
        Number.isFinite(h) &&
        Number.isFinite(l) &&
        Number.isFinite(c) &&
        c > 0
      ) {
        byTime.set(t, { t, o, h, l, c, v: Number.isFinite(v) ? v : 0 });
      }
    }
  });
  return [...byTime.values()].sort((a, b) => a.t - b.t);
}

async function mergeGoldXauUsdt(
  tf: Timeframe,
  paxgCandles: Candle[],
): Promise<{ candles: Candle[]; hasFutures: boolean }> {
  try {
    const xau = await fetchBinanceFuturesXauUsdt(tf);
    if (xau.length === 0) return { candles: paxgCandles, hasFutures: false };
    const byTime = new Map<number, Candle>();
    for (const c of paxgCandles) byTime.set(c.t, c);
    for (const c of xau) byTime.set(c.t, c);
    return {
      candles: [...byTime.values()].sort((a, b) => a.t - b.t),
      hasFutures: true,
    };
  } catch {
    return { candles: paxgCandles, hasFutures: false };
  }
}

async function fetchYahoo(
  tf: Timeframe,
  coin: CoinDef = COINS.SOL,
): Promise<Candle[]> {
  // Yahoo intraday history is limited (≈60 days for 15m, ≈730 days for 1h);
  // it is only a fallback — Coinbase is primary for intraday timeframes.
  const meta = TIMEFRAME_META[tf];
  const interval = tf === "1d" ? "1d" : tf;
  const startMs =
    meta.windowDays === null
      ? coin.startMs
      : Math.max(
          coin.startMs,
          Date.now() -
            Math.min(meta.windowDays, tf === "15m" ? 59 : 729) * DAY_MS,
        );
  const p1 = Math.floor(startMs / 1000);
  const p2 = Math.floor(Date.now() / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${coin.yahooTicker}?period1=${p1}&period2=${p2}&interval=${interval}`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
  const data = (await res.json()) as {
    chart?: {
      result?: Array<{
        timestamp?: number[];
        indicators?: {
          quote?: Array<{
            open?: (number | null)[];
            high?: (number | null)[];
            low?: (number | null)[];
            close?: (number | null)[];
            volume?: (number | null)[];
          }>;
        };
      }>;
    };
  };
  const result = data.chart?.result?.[0];
  const ts = result?.timestamp ?? [];
  const q = result?.indicators?.quote?.[0] ?? {};
  const out: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const tSec = ts[i];
    const close = q.close?.[i];
    if (typeof tSec !== "number" || typeof close !== "number" || close <= 0)
      continue;
    out.push({
      t: tSec * 1000,
      o: q.open?.[i] ?? close,
      h: q.high?.[i] ?? close,
      l: q.low?.[i] ?? close,
      c: close,
      v: q.volume?.[i] ?? 0,
    });
  }
  return out.sort((a, b) => a.t - b.t);
}

async function fetchCandles(
  tf: Timeframe,
  fetchCsv: FetchCsv,
  coin: CoinDef = COINS.SOL,
): Promise<{ candles: Candle[]; source: string }> {
  const label =
    tf === "15m"
      ? "15 menit"
      : tf === "1h"
        ? "per jam"
        : "harian";
  const sinceLabel =
    coin.id === "HYPE"
      ? "arsip Sep 2026–sekarang"
      : coin.id === "PEPE" || coin.id === "SUI"
        ? "arsip Mei 2023–sekarang"
        : "arsip 2023–sekarang";
  // Source-label suffix for the Coinbase fresh tail — only claimed
  // when the asset actually has a Coinbase product (TRX does not).
  const tailSuffix = coin.coinbaseListed
    ? ` + Coinbase Exchange · ${coin.coinbaseProduct} (ekor terbaru)`
    : "";
  // Minimum candle counts per timeframe. The daily minimum scales
  // with how long the asset has existed: 900 for a May-2023 launch
  // (PEPE/SUI, ~1.290 daily candles to Nov 2026), proportionally less
  // for HYPE (listed Dec 2024, ~716 daily candles in existence) — a
  // floor can never exceed 80% of the days since the asset launched.
  const isLateLaunch = coin.startMs > START_MS;
  const dailyFloor = isLateLaunch
    ? Math.min(900, Math.floor(((Date.now() - coin.startMs) / DAY_MS) * 0.8))
    : 1000;
  const minCandles = tf === "15m" ? 5000 : tf === "1h" ? 2000 : dailyFloor;
  if (coin.hyperliquid) {
    // HYPE routing (see the catalog note): daily comes from
    // Hyperliquid's own API (full history since the Dec 2024
    // launch); intraday (1h + 15m) comes from KuCoin spot, which
    // listed HYPE-USDT on 2024-12-07 and serves the full range since
    // listing. Fallbacks keep the older routes alive: 1h →
    // Hyperliquid's recent ~5.000 candles → Binance Vision archive;
    // 15m → the generic intraday path below (Binance Vision archive,
    // Sep 2026 onward, plus the Coinbase tail).
    if (tf === "1d") {
      try {
        const candles = await fetchHyperliquid(tf);
        if (candles.length >= dailyFloor)
          return {
            candles,
            source: `Hyperliquid · HYPE ${label} (sejak listing Des 2024)`,
          };
      } catch {
        // fall through to the archive
      }
      const candles = await fetchBinanceVision(tf, fetchCsv, coin);
      if (candles.length >= 300)
        return {
          candles,
          source: `Binance Vision · ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`,
        };
      throw new Error("Sumber data harga tidak mengembalikan cukup candle.");
    }
    if (tf === "1h") {
      try {
        const candles = await fetchKuCoinHype(tf);
        if (candles.length >= minCandles)
          return {
            candles,
            source: `KuCoin · HYPE-USDT ${label} (sejak listing Des 2024)${tailSuffix}`,
          };
      } catch {
        // fall through to Hyperliquid
      }
      try {
        const candles = await fetchHyperliquid(tf);
        if (candles.length >= minCandles)
          return {
            candles,
            source: `Hyperliquid · HYPE ${label} (±5.000 candle terakhir)`,
          };
      } catch {
        // fall through to the archive
      }
      const candles = await fetchBinanceVision(tf, fetchCsv, coin);
      if (candles.length >= 1000)
        return {
          candles,
          source: `Binance Vision · ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`,
        };
      throw new Error("Sumber data harga tidak mengembalikan cukup candle.");
    }
    // tf === "15m": KuCoin first (full range since the Dec 2024
    // listing); on failure or a short result, fall through to the
    // generic intraday path below (Binance Vision archive + tail).
    try {
      const candles = await fetchKuCoinHype(tf);
      if (candles.length >= minCandles)
        return {
          candles,
          source: `KuCoin · HYPE-USDT ${label} (sejak listing Des 2024)${tailSuffix}`,
        };
    } catch {
      // fall through to the generic intraday path
    }
  }
  if (tf !== "1d") {
    // Intraday: full history from the Binance Vision archive (from the
    // coin's listing month) plus a Coinbase tail for freshest candles.
    try {
      const paxg = await fetchBinanceVision(tf, fetchCsv, coin);
      if (paxg.length >= minCandles) {
        if (coin.id === "XAUUSD") {
          const merged = await mergeGoldXauUsdt(tf, paxg);
          return {
            candles: merged.candles,
            source: merged.hasFutures
              ? `PAXGUSDT (2023–Nov 2025) + Binance Futures XAUUSDT (Des 2025–) ${label}`
              : `Binance Vision · ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`,
          };
        }
        return {
          candles: paxg,
          source: `Binance Vision · ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`,
        };
      }
      throw new Error(
        `Binance Vision returned only ${paxg.length} candles`,
      );
    } catch {
      const candles = await fetchYahoo(tf, coin);
      if (candles.length < Math.min(minCandles, 1000))
        throw new Error(
          "Sumber data harga tidak mengembalikan cukup candle.",
        );
      return {
        candles,
        source: `Yahoo Finance · ${coin.yahooTicker} ${label}`,
      };
    }
  }
  if (coin.id === "XAUUSD" || !coin.coinbaseListed) {
    // Archive-first daily: skip the Coinbase-first path below. For
    // gold, PAXG-USD was listed on Coinbase long after Jan 2023 (its
    // Jan 2023 query returns []), so a Coinbase-first fetch could
    // silently accept a truncated history. For TRX there is no
    // Coinbase product at all (404). The Binance Vision archive
    // covers the full 2023→ window for both (with the Coinbase
    // PAXG-USD tail inside fetchBinanceVision for gold). Yahoo is
    // the fallback: GC=F — COMEX gold futures, trading days only,
    // ~980 daily candles over the window — hence gold's 900-candle
    // floor instead of minCandles; TRX-USD trades daily like the
    // other coins, so it keeps the standard floor.
    const floor = coin.id === "XAUUSD" ? 900 : minCandles;
    try {
      const paxg = await fetchBinanceVision(tf, fetchCsv, coin);
      if (paxg.length >= floor) {
        if (coin.id === "XAUUSD") {
          const merged = await mergeGoldXauUsdt(tf, paxg);
          return {
            candles: merged.candles,
            source: merged.hasFutures
              ? `PAXGUSDT (2023–Nov 2025) + Binance Futures XAUUSDT (Des 2025–) ${label}`
              : `Binance Vision · ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`,
          };
        }
        return {
          candles: paxg,
          source: `Binance Vision · ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`,
        };
      }
    } catch {
      // fall through to Yahoo
    }
    const candles = await fetchYahoo(tf, coin);
    if (candles.length < floor)
      throw new Error("Sumber data harga tidak mengembalikan cukup candle.");
    return {
      candles,
      source:
        coin.id === "XAUUSD"
          ? `Yahoo Finance · GC=F (futures emas COMEX) ${label}`
          : `Yahoo Finance · ${coin.yahooTicker} ${label}`,
    };
  }
  try {
    const candles = await fetchCoinbaseRange(
      tf,
      coin.startMs,
      Date.now(),
      coin,
    );
    if (candles.length >= minCandles)
      return {
        candles,
        source: `Coinbase Exchange · ${coin.coinbaseProduct} ${label}`,
      };
    throw new Error(`Coinbase returned only ${candles.length} candles`);
  } catch {
    // Binance Vision daily archives cover every coin from its listing
    // month — this is what saves PEPE, whose Coinbase listing (Dec 2024)
    // is far later than its May 2023 Binance launch, and whose Yahoo
    // ticker 404s.
    try {
      const candles = await fetchBinanceVision(tf, fetchCsv, coin);
      if (candles.length >= minCandles)
        return {
          candles,
          source: `Binance Vision · ${coin.binanceSymbol} ${label} (${sinceLabel})${tailSuffix}`,
        };
    } catch {
      // fall through to Yahoo
    }
    const candles = await fetchYahoo(tf, coin);
    if (candles.length < Math.min(minCandles, 1000))
      throw new Error("Sumber data harga tidak mengembalikan cukup candle.");
    return { candles, source: `Yahoo Finance · ${coin.yahooTicker} ${label}` };
  }
}

// ------------------------------------------------------------- indicators

function smaSeries(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i] ?? 0;
    if (i >= period) sum -= values[i - period] ?? 0;
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

function emaSeries(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  const k = 2 / (period + 1);
  let ema: number | null = null;
  for (let i = 0; i < values.length; i++) {
    const v = values[i] ?? 0;
    ema = ema === null ? v : v * k + ema * (1 - k);
    if (i >= period - 1) out[i] = ema;
  }
  return out;
}

function rsiSeries(closes: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(closes.length).fill(null);
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i < closes.length; i++) {
    const diff = (closes[i] ?? 0) - (closes[i - 1] ?? 0);
    const gain = Math.max(diff, 0);
    const loss = Math.max(-diff, 0);
    if (i <= period) {
      avgGain += gain / period;
      avgLoss += loss / period;
      if (i === period)
        out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
  }
  return out;
}

function macdSeries(
  closes: number[],
  fastP = 12,
  slowP = 26,
  sigP = 9,
): {
  macd: (number | null)[];
  signal: (number | null)[];
} {
  const fast = emaSeries(closes, fastP);
  const slow = emaSeries(closes, slowP);
  const macdRaw: number[] = new Array(closes.length).fill(0);
  const macd: (number | null)[] = new Array(closes.length).fill(null);
  for (let i = 0; i < closes.length; i++) {
    const f = fast[i];
    const s = slow[i];
    if (f !== null && f !== undefined && s !== null && s !== undefined) {
      macd[i] = f - s;
      macdRaw[i] = f - s;
    }
  }
  const signalRaw = emaSeries(macdRaw, sigP);
  const signal: (number | null)[] = new Array(closes.length).fill(null);
  const readyFrom = slowP + sigP - 2;
  for (let i = 0; i < closes.length; i++) {
    if (macd[i] !== null && i >= readyFrom) signal[i] = signalRaw[i] ?? null;
  }
  return { macd, signal };
}

function trueRanges(candles: Candle[]): number[] {
  return candles.map((cd, i) => {
    if (i === 0) return cd.h - cd.l;
    const prev = candles[i - 1]?.c ?? cd.c;
    return Math.max(
      cd.h - cd.l,
      Math.abs(cd.h - prev),
      Math.abs(cd.l - prev),
    );
  });
}

function atrSeries(candles: Candle[], period = 14): (number | null)[] {
  const trs = trueRanges(candles);
  const out: (number | null)[] = new Array(candles.length).fill(null);
  let atr: number | null = null;
  for (let i = 0; i < candles.length; i++) {
    const tr = trs[i] ?? 0;
    if (i < period) {
      atr = atr === null ? tr : atr + (tr - atr) / (i + 1);
      if (i === period - 1) out[i] = atr;
    } else if (atr !== null) {
      atr = (atr * (period - 1) + tr) / period;
      out[i] = atr;
    }
  }
  return out;
}

function adxSeries(
  candles: Candle[],
  period = 14,
): { adx: (number | null)[]; plusDi: (number | null)[]; minusDi: (number | null)[] } {
  const n = candles.length;
  const adx: (number | null)[] = new Array(n).fill(null);
  const plusDi: (number | null)[] = new Array(n).fill(null);
  const minusDi: (number | null)[] = new Array(n).fill(null);
  const trs = trueRanges(candles);
  let smTr = 0;
  let smPlus = 0;
  let smMinus = 0;
  const dx: (number | null)[] = new Array(n).fill(null);
  for (let i = 1; i < n; i++) {
    const cur = candles[i];
    const prev = candles[i - 1];
    if (!cur || !prev) continue;
    const upMove = cur.h - prev.h;
    const downMove = prev.l - cur.l;
    const plusDm = upMove > downMove && upMove > 0 ? upMove : 0;
    const minusDm = downMove > upMove && downMove > 0 ? downMove : 0;
    const tr = trs[i] ?? 0;
    if (i <= period) {
      smTr += tr;
      smPlus += plusDm;
      smMinus += minusDm;
    } else {
      smTr = smTr - smTr / period + tr;
      smPlus = smPlus - smPlus / period + plusDm;
      smMinus = smMinus - smMinus / period + minusDm;
    }
    if (i >= period && smTr > 0) {
      const p = (smPlus / smTr) * 100;
      const m = (smMinus / smTr) * 100;
      plusDi[i] = p;
      minusDi[i] = m;
      const denom = p + m;
      dx[i] = denom === 0 ? 0 : (Math.abs(p - m) / denom) * 100;
    }
  }
  let adxVal: number | null = null;
  let count = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const d = dx[i];
    if (d === null || d === undefined) continue;
    if (adxVal === null) {
      sum += d;
      count++;
      if (count === period) {
        adxVal = sum / period;
        adx[i] = adxVal;
      }
    } else {
      adxVal = (adxVal * (period - 1) + d) / period;
      adx[i] = adxVal;
    }
  }
  return { adx, plusDi, minusDi };
}

function supertrendSeries(
  candles: Candle[],
  period = 10,
  mult = 3,
): (number | null)[] {
  // +1 while price is above the supertrend line, −1 while below.
  const atr = atrSeries(candles, period);
  const n = candles.length;
  const out: (number | null)[] = new Array(n).fill(null);
  let finalUpper: number | null = null;
  let finalLower: number | null = null;
  let trendUp: boolean | null = null;
  for (let i = 0; i < n; i++) {
    const cd = candles[i];
    const a = atr[i];
    if (!cd || a === null || a === undefined) continue;
    const hl2 = (cd.h + cd.l) / 2;
    const basicUpper = hl2 + mult * a;
    const basicLower = hl2 - mult * a;
    const prevClose = i > 0 ? (candles[i - 1]?.c ?? cd.c) : cd.c;
    finalUpper =
      finalUpper === null || basicUpper < finalUpper || prevClose > finalUpper
        ? basicUpper
        : finalUpper;
    finalLower =
      finalLower === null || basicLower > finalLower || prevClose < finalLower
        ? basicLower
        : finalLower;
    if (trendUp === null) {
      trendUp = cd.c >= finalLower;
    } else if (trendUp && cd.c < finalLower) {
      trendUp = false;
    } else if (!trendUp && cd.c > finalUpper) {
      trendUp = true;
    }
    out[i] = trendUp ? 1 : -1;
  }
  return out;
}

// ------------------------------------------------- variants & exit rules

// Module ids are stable; the client renders labels for them.
export const MODULE_IDS = [
  "ema",
  "rsi",
  "macd",
  "bollinger",
  "stochastic",
  "adx",
  "atr",
  "volume",
  "supertrend",
] as const;

export type ModuleId = (typeof MODULE_IDS)[number];

// Parameter variants per module. `params` is the human-readable parameter
// summary rendered by the client next to the module name.
export const VARIANT_CATALOG: Record<
  ModuleId,
  { id: string; params: string }[]
> = {
  ema: [
    { id: "std", params: "20/50 · tren 200" },
    { id: "fast", params: "10/30 · tren 100" },
    { id: "slow", params: "30/100 · tren 200" },
  ],
  rsi: [
    { id: "std", params: "14 · 35/65" },
    { id: "strict", params: "14 · 30/70" },
    { id: "fast", params: "7 · 30/70" },
  ],
  macd: [
    { id: "std", params: "12/26/9" },
    { id: "fast", params: "8/21/5" },
    { id: "slow", params: "19/39/9" },
  ],
  bollinger: [
    { id: "std", params: "20 · 2,0σ" },
    { id: "tight", params: "20 · 1,5σ" },
    { id: "wide", params: "20 · 2,5σ" },
  ],
  stochastic: [
    { id: "std", params: "14/3 · 30/70" },
    { id: "fast", params: "9/3 · 20/80" },
    { id: "slow", params: "21/5 · 30/70" },
  ],
  adx: [
    { id: "std", params: "14 · ADX>25" },
    { id: "sensitive", params: "14 · ADX>20" },
    { id: "strict", params: "14 · ADX>30" },
  ],
  atr: [
    { id: "std", params: "14 · 1,0×ATR" },
    { id: "wide", params: "14 · 1,5×ATR" },
    { id: "fast", params: "10 · 1,0×ATR" },
  ],
  volume: [
    { id: "std", params: ">1,2× rata-rata 20" },
    { id: "loose", params: ">1,1× rata-rata 20" },
    { id: "strict", params: ">1,5× rata-rata 20" },
  ],
  supertrend: [
    { id: "std", params: "10 · 3,0×" },
    { id: "fast", params: "7 · 2,0×" },
    { id: "slow", params: "14 · 3,5×" },
  ],
};

export type ExitConfig = {
  key: string;
  mode: "flip" | "flat" | "indicator";
  indicator: ModuleId | null;
  tpPct: number | null; // % price move in favor → take profit
  slPct: number | null; // % price move against → stop loss
  label: string;
  short: string;
  // Wide-search ("Pencarian Luas") extensions — all optional; every
  // pre-existing exit leaves them unset and behaves exactly as before.
  family?: string | null; // "A".."F" exit family of the wide catalog
  ownVariant?: boolean; // indicator exit reads the config's OWN variant of that module
  trailActPct?: number | null; // trailing stop: activation gain %
  trailDistPct?: number | null; // trailing stop: give-back distance %
  maxHoldDays?: number | null; // time stop: max holding time in days
  atrStopMult?: number | null; // ATR stop: multiple of ATR at entry
};

// Signal-based exits are shared by every timeframe; the percent TP/SL
// entries differ per timeframe (see TP_SL_EXITS below) — a 20% TP is a
// swing target and would almost never trigger inside a 15-minute scalp.
const SIGNAL_EXITS: ExitConfig[] = [
  {
    key: "flip",
    mode: "flip",
    indicator: null,
    tpPct: null,
    slPct: null,
    label: "Keluar & balik arah mengikuti sinyal gabungan",
    short: "Ikuti sinyal",
  },
  {
    key: "flat",
    mode: "flat",
    indicator: null,
    tpPct: null,
    slPct: null,
    label: "Keluar ke posisi datar saat sinyal berbalik (tanpa balik arah langsung)",
    short: "Keluar ke datar",
  },
  {
    key: "ind-supertrend",
    mode: "indicator",
    indicator: "supertrend",
    tpPct: null,
    slPct: null,
    label: "Keluar saat Supertrend standar berbalik arah",
    short: "Exit Supertrend",
  },
  {
    key: "ind-ema",
    mode: "indicator",
    indicator: "ema",
    tpPct: null,
    slPct: null,
    label: "Keluar saat tren EMA standar berbalik",
    short: "Exit EMA",
  },
  {
    key: "ind-macd",
    mode: "indicator",
    indicator: "macd",
    tpPct: null,
    slPct: null,
    label: "Keluar saat MACD standar berbalik",
    short: "Exit MACD",
  },
  {
    key: "ind-rsi",
    mode: "indicator",
    indicator: "rsi",
    tpPct: null,
    slPct: null,
    label: "Keluar saat RSI standar memberi sinyal berlawanan",
    short: "Exit RSI",
  },
  {
    key: "ind-bollinger",
    mode: "indicator",
    indicator: "bollinger",
    tpPct: null,
    slPct: null,
    label: "Keluar saat Bollinger standar menyentuh pita berlawanan (target mean-reversion tercapai)",
    short: "Exit Bollinger",
  },
];

// Percent TP/SL exits per timeframe. Scalping (15m) targets are small —
// these coins typically move a fraction of a percent per 15-minute
// candle — and the 1h intraday set sits between scalping and swing.
const TP_SL_EXITS: Record<Timeframe, ExitConfig[]> = {
  "15m": [
    {
      key: "tp1sl05",
      mode: "flip",
      indicator: null,
      tpPct: 1,
      slPct: 0.5,
      label: "Ikuti sinyal + TP +1% · SL −0,5% (harga)",
      short: "TP1/SL0,5",
    },
    {
      key: "tp2sl1",
      mode: "flip",
      indicator: null,
      tpPct: 2,
      slPct: 1,
      label: "Ikuti sinyal + TP +2% · SL −1% (harga)",
      short: "TP2/SL1",
    },
    {
      key: "tp3sl15",
      mode: "flip",
      indicator: null,
      tpPct: 3,
      slPct: 1.5,
      label: "Ikuti sinyal + TP +3% · SL −1,5% (harga)",
      short: "TP3/SL1,5",
    },
    {
      key: "tp2sl05",
      mode: "flip",
      indicator: null,
      tpPct: 2,
      slPct: 0.5,
      label: "Ikuti sinyal + TP +2% · SL −0,5% (harga)",
      short: "TP2/SL0,5",
    },
    {
      key: "tp15sl1",
      mode: "flip",
      indicator: null,
      tpPct: 1.5,
      slPct: 1,
      label: "Ikuti sinyal + TP +1,5% · SL −1% (harga)",
      short: "TP1,5/SL1",
    },
    {
      key: "tp1sl1",
      mode: "flip",
      indicator: null,
      tpPct: 1,
      slPct: 1,
      label: "Ikuti sinyal + TP +1% · SL −1% (harga)",
      short: "TP1/SL1",
    },
    {
      key: "tp2sl1-flat",
      mode: "flat",
      indicator: null,
      tpPct: 2,
      slPct: 1,
      label: "Keluar ke datar + TP +2% · SL −1% (harga)",
      short: "TP2/SL1 + datar",
    },
    {
      key: "tp2sl1-st",
      mode: "indicator",
      indicator: "supertrend",
      tpPct: 2,
      slPct: 1,
      label: "Exit Supertrend + TP +2% · SL −1% (harga)",
      short: "TP2/SL1 + Exit ST",
    },
  ],
  "1h": [
    {
      key: "tp2sl1",
      mode: "flip",
      indicator: null,
      tpPct: 2,
      slPct: 1,
      label: "Ikuti sinyal + TP +2% · SL −1% (harga)",
      short: "TP2/SL1",
    },
    {
      key: "tp4sl2",
      mode: "flip",
      indicator: null,
      tpPct: 4,
      slPct: 2,
      label: "Ikuti sinyal + TP +4% · SL −2% (harga)",
      short: "TP4/SL2",
    },
    {
      key: "tp6sl3",
      mode: "flip",
      indicator: null,
      tpPct: 6,
      slPct: 3,
      label: "Ikuti sinyal + TP +6% · SL −3% (harga)",
      short: "TP6/SL3",
    },
    {
      key: "tp4sl1",
      mode: "flip",
      indicator: null,
      tpPct: 4,
      slPct: 1,
      label: "Ikuti sinyal + TP +4% · SL −1% (harga)",
      short: "TP4/SL1",
    },
    {
      key: "tp3sl2",
      mode: "flip",
      indicator: null,
      tpPct: 3,
      slPct: 2,
      label: "Ikuti sinyal + TP +3% · SL −2% (harga)",
      short: "TP3/SL2",
    },
    {
      key: "tp2sl2",
      mode: "flip",
      indicator: null,
      tpPct: 2,
      slPct: 2,
      label: "Ikuti sinyal + TP +2% · SL −2% (harga)",
      short: "TP2/SL2",
    },
    {
      key: "tp4sl2-flat",
      mode: "flat",
      indicator: null,
      tpPct: 4,
      slPct: 2,
      label: "Keluar ke datar + TP +4% · SL −2% (harga)",
      short: "TP4/SL2 + datar",
    },
    {
      key: "tp4sl2-st",
      mode: "indicator",
      indicator: "supertrend",
      tpPct: 4,
      slPct: 2,
      label: "Exit Supertrend + TP +4% · SL −2% (harga)",
      short: "TP4/SL2 + Exit ST",
    },
  ],
  "1d": [
  {
    key: "tp10sl5",
    mode: "flip",
    indicator: null,
    tpPct: 10,
    slPct: 5,
    label: "Ikuti sinyal + TP +10% · SL −5% (harga)",
    short: "TP10/SL5",
  },
  {
    key: "tp20sl10",
    mode: "flip",
    indicator: null,
    tpPct: 20,
    slPct: 10,
    label: "Ikuti sinyal + TP +20% · SL −10% (harga)",
    short: "TP20/SL10",
  },
  {
    key: "tp30sl15",
    mode: "flip",
    indicator: null,
    tpPct: 30,
    slPct: 15,
    label: "Ikuti sinyal + TP +30% · SL −15% (harga)",
    short: "TP30/SL15",
  },
  {
    key: "tp20sl5",
    mode: "flip",
    indicator: null,
    tpPct: 20,
    slPct: 5,
    label: "Ikuti sinyal + TP +20% · SL −5% (harga)",
    short: "TP20/SL5",
  },
  {
    key: "tp10sl10",
    mode: "flip",
    indicator: null,
    tpPct: 10,
    slPct: 10,
    label: "Ikuti sinyal + TP +10% · SL −10% (harga)",
    short: "TP10/SL10",
  },
  {
    key: "tp15sl7",
    mode: "flip",
    indicator: null,
    tpPct: 15,
    slPct: 7,
    label: "Ikuti sinyal + TP +15% · SL −7% (harga)",
    short: "TP15/SL7",
  },
  {
    key: "tp20sl10-flat",
    mode: "flat",
    indicator: null,
    tpPct: 20,
    slPct: 10,
    label: "Keluar ke datar + TP +20% · SL −10% (harga)",
    short: "TP20/SL10 + datar",
  },
  {
    key: "tp20sl10-st",
    mode: "indicator",
    indicator: "supertrend",
    tpPct: 20,
    slPct: 10,
    label: "Exit Supertrend + TP +20% · SL −10% (harga)",
    short: "TP20/SL10 + Exit ST",
  },
  ],
};

export function exitCatalogFor(tf: Timeframe): ExitConfig[] {
  return [...SIGNAL_EXITS, ...TP_SL_EXITS[tf]];
}

// Daily catalog kept for compatibility with older references.
export const EXIT_CATALOG: ExitConfig[] = exitCatalogFor("1d");

const FLIP_EXIT: ExitConfig = SIGNAL_EXITS[0] as ExitConfig;

// ------------------------------------------ wide-search exit grid
// The Pencarian Luas exit catalog: 31 rules in 6 families. Family A
// (percent TP/SL) and B (signal flip) apply to every configuration;
// family C (own-indicator reversal) applies only when the referenced
// module is IN the configuration — without it the rule would collapse
// onto another exit and double-count; family F (ATR stop) likewise
// requires the ATR module. Families D (trailing) and E (time limit)
// apply to every configuration. The catalog is identical on every
// timeframe so planned counts stay comparable.
export const WIDE_EXIT_CATALOG: ExitConfig[] = (() => {
  const out: ExitConfig[] = [];
  const tpSlPairs: [number, number][] = [
    [10, 5],
    [15, 5],
    [15, 10],
    [20, 10],
    [20, 15],
    [25, 10],
    [25, 15],
    [30, 15],
    [30, 20],
    [50, 20],
  ];
  for (const [tp, sl] of tpSlPairs) {
    out.push({
      key: `tp${tp}sl${sl}`,
      mode: "flip",
      indicator: null,
      tpPct: tp,
      slPct: sl,
      label: `Ikuti sinyal + TP +${tp}% · SL −${sl}% (harga)`,
      short: `TP${tp}/SL${sl}`,
      family: "A",
    });
  }
  out.push({ ...FLIP_EXIT, family: "B" });
  const ownExits: { key: string; ind: ModuleId; label: string; short: string }[] = [
    {
      key: "own-rsi",
      ind: "rsi",
      label: "Keluar saat RSI konfigurasi sendiri berbalik arah",
      short: "Exit RSI sendiri",
    },
    {
      key: "own-macd",
      ind: "macd",
      label: "Keluar saat MACD konfigurasi sendiri berbalik arah",
      short: "Exit MACD sendiri",
    },
    {
      key: "own-supertrend",
      ind: "supertrend",
      label: "Keluar saat Supertrend konfigurasi sendiri berbalik arah",
      short: "Exit Supertrend sendiri",
    },
    {
      key: "own-ema",
      ind: "ema",
      label: "Keluar saat harga memotong EMA lambat konfigurasi sendiri",
      short: "Exit potong EMA",
    },
    {
      key: "own-bollinger",
      ind: "bollinger",
      label: "Keluar saat harga memotong garis tengah Bollinger konfigurasi sendiri",
      short: "Exit potong Bollinger",
    },
  ];
  for (const o of ownExits) {
    out.push({
      key: o.key,
      mode: "indicator",
      indicator: o.ind,
      tpPct: null,
      slPct: null,
      label: o.label,
      short: o.short,
      family: "C",
      ownVariant: true,
    });
  }
  for (const act of [15, 25, 40]) {
    for (const dist of [10, 15, 20]) {
      out.push({
        key: `trail${act}x${dist}`,
        mode: "flip",
        indicator: null,
        tpPct: null,
        slPct: null,
        label: `Trailing stop: aktif di +${act}%, jarak ${dist}% dari puncak`,
        short: `Trailing ${act}/${dist}`,
        family: "D",
        trailActPct: act,
        trailDistPct: dist,
      });
    }
  }
  for (const days of [7, 14, 30]) {
    out.push({
      key: `hold${days}d`,
      mode: "flip",
      indicator: null,
      tpPct: null,
      slPct: null,
      label: `Batas waktu: posisi ditutup setelah ${days} hari`,
      short: `Maks ${days} hari`,
      family: "E",
      maxHoldDays: days,
    });
  }
  for (const mult of [1.5, 2, 3]) {
    out.push({
      key: `atrstop${Math.round(mult * 10)}`,
      mode: "flip",
      indicator: null,
      tpPct: null,
      slPct: null,
      label: `Stop ATR: ${fmtSpecNum(mult)}× ATR periode konfigurasi dari harga masuk`,
      short: `Stop ATR ${fmtSpecNum(mult)}×`,
      family: "F",
      atrStopMult: mult,
    });
  }
  return out;
})();

// Exit rules applicable to one entry configuration, in catalog order
// (A, B, C for present modules, D, E, F when ATR is present). This is
// the deduplication the design calls for: family C without its module
// and family F without ATR are never evaluated or counted.
function wideExitsForEntry(modules: readonly ModuleId[]): ExitConfig[] {
  const set = new Set<string>(modules);
  return WIDE_EXIT_CATALOG.filter((e) => {
    if (e.family === "C") return e.indicator !== null && set.has(e.indicator);
    if (e.family === "F") return set.has("atr");
    return true;
  });
}

// ------------------------------------------- parameterized signal builders

function emaSignal(
  closes: number[],
  fast: number,
  slow: number,
  trend: number,
): Int8Array {
  const n = closes.length;
  const ef = emaSeries(closes, fast);
  const es = emaSeries(closes, slow);
  const et = emaSeries(closes, trend);
  const s = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const a = ef[i];
    const b = es[i];
    const t = et[i];
    const close = closes[i] ?? 0;
    if (a == null || b == null || t == null) continue;
    if (a > b && close > t) s[i] = 1;
    else if (a < b && close < t) s[i] = -1;
  }
  return s;
}

function rsiSignal(
  closes: number[],
  period: number,
  lo: number,
  hi: number,
): Int8Array {
  const n = closes.length;
  const rsi = rsiSeries(closes, period);
  const s = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const r = rsi[i];
    if (r == null) continue;
    if (r < lo) s[i] = 1;
    else if (r > hi) s[i] = -1;
  }
  return s;
}

function macdSignal(
  closes: number[],
  fast: number,
  slow: number,
  sig: number,
): Int8Array {
  const n = closes.length;
  const { macd, signal } = macdSeries(closes, fast, slow, sig);
  const s = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const m = macd[i];
    const g = signal[i];
    if (m == null || g == null) continue;
    s[i] = m > g ? 1 : m < g ? -1 : 0;
  }
  return s;
}

function bollingerSignal(
  closes: number[],
  period: number,
  mult: number,
): Int8Array {
  const n = closes.length;
  const s = new Int8Array(n);
  // Rolling mean/variance — the naive per-candle slice stdev is O(n·period)
  // with heavy allocation and too slow over ~136k intraday candles.
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const close = closes[i] ?? 0;
    sum += close;
    sumSq += close * close;
    if (i >= period) {
      const leaving = closes[i - period] ?? 0;
      sum -= leaving;
      sumSq -= leaving * leaving;
    }
    if (i < period - 1) continue;
    const mean = sum / period;
    const variance = Math.max(sumSq / period - mean * mean, 0);
    const sd = Math.sqrt(variance);
    if (close <= mean - mult * sd) s[i] = 1;
    else if (close >= mean + mult * sd) s[i] = -1;
  }
  return s;
}

function stochasticSignal(
  candles: Candle[],
  closes: number[],
  kPeriod: number,
  dPeriod: number,
  lo: number,
  hi: number,
): Int8Array {
  const n = closes.length;
  const kArr: (number | null)[] = new Array(n).fill(null);
  for (let i = kPeriod - 1; i < n; i++) {
    let hh = -Infinity;
    let ll = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      const cd = candles[j];
      if (!cd) continue;
      hh = Math.max(hh, cd.h);
      ll = Math.min(ll, cd.l);
    }
    const close = closes[i] ?? 0;
    kArr[i] = hh === ll ? 50 : ((close - ll) / (hh - ll)) * 100;
  }
  const kVals = kArr.map((v) => v ?? 50);
  const dArr = smaSeries(kVals, dPeriod);
  const s = new Int8Array(n);
  for (let i = 1; i < n; i++) {
    const k = kArr[i];
    const kp = kArr[i - 1];
    const d = dArr[i];
    const dp = dArr[i - 1];
    if (k == null || kp == null || d == null || dp == null) continue;
    if (kp <= dp && k > d && k < lo) s[i] = 1;
    else if (kp >= dp && k < d && k > hi) s[i] = -1;
  }
  return s;
}

function adxSignal(
  candles: Candle[],
  period: number,
  threshold: number,
): Int8Array {
  const n = candles.length;
  const { adx, plusDi, minusDi } = adxSeries(candles, period);
  const s = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const a = adx[i];
    const p = plusDi[i];
    const m = minusDi[i];
    if (a == null || p == null || m == null || a <= threshold) continue;
    s[i] = p > m ? 1 : p < m ? -1 : 0;
  }
  return s;
}

function atrSignal(
  candles: Candle[],
  closes: number[],
  period: number,
  mult: number,
): Int8Array {
  const n = candles.length;
  const atr = atrSeries(candles, period);
  const mid = smaSeries(closes, 20);
  const s = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const a = atr[i];
    const m = mid[i];
    const close = closes[i] ?? 0;
    if (a == null || m == null) continue;
    if (close > m + mult * a) s[i] = 1;
    else if (close < m - mult * a) s[i] = -1;
  }
  return s;
}

function volumeSignal(
  closes: number[],
  volumes: number[],
  mult: number,
  period = 20,
): Int8Array {
  const n = closes.length;
  const vSma = smaSeries(volumes, period);
  const s = new Int8Array(n);
  for (let i = 1; i < n; i++) {
    const vs = vSma[i];
    const vol = volumes[i] ?? 0;
    if (vs == null || vs <= 0) continue;
    const up = (closes[i] ?? 0) > (closes[i - 1] ?? 0);
    const down = (closes[i] ?? 0) < (closes[i - 1] ?? 0);
    if (vol > mult * vs && up) s[i] = 1;
    else if (vol > mult * vs && down) s[i] = -1;
  }
  return s;
}

function supertrendSignal(
  candles: Candle[],
  period: number,
  mult: number,
): Int8Array {
  const n = candles.length;
  const st = supertrendSeries(candles, period, mult);
  const s = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const v = st[i];
    if (v == null) continue;
    s[i] = v > 0 ? 1 : -1;
  }
  return s;
}

// Builds one signal array per (module, variant) pair, keyed "module:variant".
function buildVariantSignals(
  candles: Candle[],
): Map<string, Int8Array> {
  const closes = candles.map((c) => c.c);
  const volumes = candles.map((c) => c.v);
  const signals = new Map<string, Int8Array>();
  const put = (mod: ModuleId, variant: string, s: Int8Array) =>
    signals.set(`${mod}:${variant}`, s);

  put("ema", "std", emaSignal(closes, 20, 50, 200));
  put("ema", "fast", emaSignal(closes, 10, 30, 100));
  put("ema", "slow", emaSignal(closes, 30, 100, 200));

  put("rsi", "std", rsiSignal(closes, 14, 35, 65));
  put("rsi", "strict", rsiSignal(closes, 14, 30, 70));
  put("rsi", "fast", rsiSignal(closes, 7, 30, 70));

  put("macd", "std", macdSignal(closes, 12, 26, 9));
  put("macd", "fast", macdSignal(closes, 8, 21, 5));
  put("macd", "slow", macdSignal(closes, 19, 39, 9));

  put("bollinger", "std", bollingerSignal(closes, 20, 2));
  put("bollinger", "tight", bollingerSignal(closes, 20, 1.5));
  put("bollinger", "wide", bollingerSignal(closes, 20, 2.5));

  put("stochastic", "std", stochasticSignal(candles, closes, 14, 3, 30, 70));
  put("stochastic", "fast", stochasticSignal(candles, closes, 9, 3, 20, 80));
  put("stochastic", "slow", stochasticSignal(candles, closes, 21, 5, 30, 70));

  put("adx", "std", adxSignal(candles, 14, 25));
  put("adx", "sensitive", adxSignal(candles, 14, 20));
  put("adx", "strict", adxSignal(candles, 14, 30));

  put("atr", "std", atrSignal(candles, closes, 14, 1));
  put("atr", "wide", atrSignal(candles, closes, 14, 1.5));
  put("atr", "fast", atrSignal(candles, closes, 10, 1));

  put("volume", "std", volumeSignal(closes, volumes, 1.2));
  put("volume", "loose", volumeSignal(closes, volumes, 1.1));
  put("volume", "strict", volumeSignal(closes, volumes, 1.5));

  put("supertrend", "std", supertrendSignal(candles, 10, 3));
  put("supertrend", "fast", supertrendSignal(candles, 7, 2));
  put("supertrend", "slow", supertrendSignal(candles, 14, 3.5));

  return signals;
}

// ------------------------------------- parameter specs & wide grid
// Every variant — the 27 legacy named ones and the wide search's
// 120-variant grid — resolves to ONE parameter spec, and one builder
// turns a spec into a signal array. This is what lets Dry Run and the
// trade-history replay evaluate wide-search configurations: their
// variant ids are just specs they have not seen before, resolved by
// the same code path. Legacy ids map to their exact historical
// parameters, so old stored configurations evaluate identically.

export type VariantSpec =
  | { kind: "ema"; fast: number; slow: number; trend: number } // trend 0 = no trend filter
  | { kind: "rsi"; period: number; lo: number; hi: number }
  | { kind: "macd"; fast: number; slow: number; signal: number }
  | { kind: "bollinger"; period: number; mult: number; mode: "reversi" | "breakout" }
  | { kind: "stochastic"; k: number; d: number; lo: number; hi: number }
  | { kind: "adx"; period: number; threshold: number }
  | { kind: "atr"; period: number; mult: number }
  | { kind: "volume"; period: number; mult: number }
  | { kind: "supertrend"; period: number; mult: number };

const LEGACY_SPECS: Record<ModuleId, Record<string, VariantSpec>> = {
  ema: {
    std: { kind: "ema", fast: 20, slow: 50, trend: 200 },
    fast: { kind: "ema", fast: 10, slow: 30, trend: 100 },
    slow: { kind: "ema", fast: 30, slow: 100, trend: 200 },
  },
  rsi: {
    std: { kind: "rsi", period: 14, lo: 35, hi: 65 },
    strict: { kind: "rsi", period: 14, lo: 30, hi: 70 },
    fast: { kind: "rsi", period: 7, lo: 30, hi: 70 },
  },
  macd: {
    std: { kind: "macd", fast: 12, slow: 26, signal: 9 },
    fast: { kind: "macd", fast: 8, slow: 21, signal: 5 },
    slow: { kind: "macd", fast: 19, slow: 39, signal: 9 },
  },
  bollinger: {
    std: { kind: "bollinger", period: 20, mult: 2, mode: "reversi" },
    tight: { kind: "bollinger", period: 20, mult: 1.5, mode: "reversi" },
    wide: { kind: "bollinger", period: 20, mult: 2.5, mode: "reversi" },
  },
  stochastic: {
    std: { kind: "stochastic", k: 14, d: 3, lo: 30, hi: 70 },
    fast: { kind: "stochastic", k: 9, d: 3, lo: 20, hi: 80 },
    slow: { kind: "stochastic", k: 21, d: 5, lo: 30, hi: 70 },
  },
  adx: {
    std: { kind: "adx", period: 14, threshold: 25 },
    sensitive: { kind: "adx", period: 14, threshold: 20 },
    strict: { kind: "adx", period: 14, threshold: 30 },
  },
  atr: {
    std: { kind: "atr", period: 14, mult: 1 },
    wide: { kind: "atr", period: 14, mult: 1.5 },
    fast: { kind: "atr", period: 10, mult: 1 },
  },
  volume: {
    std: { kind: "volume", period: 20, mult: 1.2 },
    loose: { kind: "volume", period: 20, mult: 1.1 },
    strict: { kind: "volume", period: 20, mult: 1.5 },
  },
  supertrend: {
    std: { kind: "supertrend", period: 10, mult: 3 },
    fast: { kind: "supertrend", period: 7, mult: 2 },
    slow: { kind: "supertrend", period: 14, mult: 3.5 },
  },
};

function specKey(spec: VariantSpec): string {
  // Canonical parameter identity — two variant ids with the same key
  // are the SAME configuration and must never be counted twice.
  return JSON.stringify(spec);
}

function fmtSpecNum(v: number): string {
  return String(v).replace(".", ",");
}

export type GridVariant = { id: string; params: string; spec: VariantSpec };

// The wide search's per-module parameter grid (120 variants total).
// Ids encode their parameters so any stored row stays self-describing.
export const GRID_VARIANTS: Record<ModuleId, GridVariant[]> = (() => {
  const out = {} as Record<ModuleId, GridVariant[]>;
  const ema: GridVariant[] = [];
  for (const fast of [5, 9, 12, 20]) {
    for (const slow of [26, 50, 100, 200]) {
      ema.push({
        id: `f${fast}s${slow}`,
        params: `${fast}/${slow}`,
        spec: { kind: "ema", fast, slow, trend: 0 },
      });
    }
  }
  out.ema = ema;
  const rsi: GridVariant[] = [];
  for (const period of [7, 10, 14, 21]) {
    for (const [lo, hi] of [
      [20, 80],
      [25, 75],
      [30, 70],
      [35, 65],
    ] as const) {
      rsi.push({
        id: `p${period}t${lo}`,
        params: `${period} · ${lo}/${hi}`,
        spec: { kind: "rsi", period, lo, hi },
      });
    }
  }
  out.rsi = rsi;
  const macd: GridVariant[] = [];
  for (const fast of [5, 8, 12]) {
    for (const slow of [21, 26, 35]) {
      for (const signal of [5, 9]) {
        macd.push({
          id: `f${fast}s${slow}g${signal}`,
          params: `${fast}/${slow}/${signal}`,
          spec: { kind: "macd", fast, slow, signal },
        });
      }
    }
  }
  out.macd = macd;
  const bollinger: GridVariant[] = [];
  for (const period of [10, 20, 30]) {
    for (const mult of [1.5, 2, 2.5]) {
      for (const mode of ["reversi", "breakout"] as const) {
        bollinger.push({
          id: `p${period}d${Math.round(mult * 10)}${mode === "reversi" ? "r" : "b"}`,
          params: `${period} · ${fmtSpecNum(mult)}σ · ${mode}`,
          spec: { kind: "bollinger", period, mult, mode },
        });
      }
    }
  }
  out.bollinger = bollinger;
  const stochastic: GridVariant[] = [];
  for (const k of [5, 9, 14, 21]) {
    for (const d of [3, 5]) {
      for (const [lo, hi] of [
        [20, 80],
        [25, 75],
      ] as const) {
        stochastic.push({
          id: `k${k}d${d}t${lo}`,
          params: `${k}/${d} · ${lo}/${hi}`,
          spec: { kind: "stochastic", k, d, lo, hi },
        });
      }
    }
  }
  out.stochastic = stochastic;
  const adx: GridVariant[] = [];
  for (const period of [10, 14, 20]) {
    for (const threshold of [20, 25, 30]) {
      adx.push({
        id: `p${period}t${threshold}`,
        params: `${period} · ADX>${threshold}`,
        spec: { kind: "adx", period, threshold },
      });
    }
  }
  out.adx = adx;
  const atr: GridVariant[] = [];
  for (const period of [10, 14, 20]) {
    for (const mult of [1.5, 2, 3]) {
      atr.push({
        id: `p${period}m${Math.round(mult * 10)}`,
        params: `${period} · ${fmtSpecNum(mult)}×ATR`,
        spec: { kind: "atr", period, mult },
      });
    }
  }
  out.atr = atr;
  const volume: GridVariant[] = [];
  for (const period of [10, 20, 30]) {
    for (const mult of [1.5, 2, 3]) {
      volume.push({
        id: `p${period}m${Math.round(mult * 10)}`,
        params: `>${fmtSpecNum(mult)}× rata-rata ${period}`,
        spec: { kind: "volume", period, mult },
      });
    }
  }
  out.volume = volume;
  const supertrend: GridVariant[] = [];
  for (const period of [7, 10, 14]) {
    for (const mult of [2, 3, 4]) {
      supertrend.push({
        id: `p${period}m${mult}`,
        params: `${period} · ${mult}×`,
        spec: { kind: "supertrend", period, mult },
      });
    }
  }
  out.supertrend = supertrend;
  return out;
})();

// Sizes 5–9 use a reduced per-module list: the two core grid variants
// plus the legacy "std" variant — deduplicated by parameter identity
// (for MACD, Bollinger, ADX, and Supertrend the legacy std IS one of
// the core variants, so those modules honestly contribute 2, not 3).
const CORE_VARIANT_IDS: Record<ModuleId, [string, string]> = {
  ema: ["f12s50", "f20s200"],
  rsi: ["p14t30", "p7t25"],
  macd: ["f12s26g9", "f5s35g5"],
  bollinger: ["p20d20r", "p20d25b"],
  stochastic: ["k14d3t20", "k9d3t25"],
  adx: ["p14t25", "p20t20"],
  atr: ["p14m20", "p10m30"],
  volume: ["p20m20", "p10m15"],
  supertrend: ["p10m3", "p7m2"],
};

export function resolveVariantSpec(
  mod: ModuleId,
  variantId: string,
): VariantSpec | null {
  const legacy = LEGACY_SPECS[mod][variantId];
  if (legacy) return legacy;
  const grid = GRID_VARIANTS[mod].find((v) => v.id === variantId);
  return grid ? grid.spec : null;
}

// Distinct variant ids a module contributes at a given subset size:
// the full 120-variant grid for sizes 1–4, the reduced core list for
// sizes 5–9.
function variantIdsForSize(mod: ModuleId, size: number): string[] {
  if (size <= 4) return GRID_VARIANTS[mod].map((v) => v.id);
  const seen = new Map<string, string>();
  for (const id of [...CORE_VARIANT_IDS[mod], "std"]) {
    const spec = resolveVariantSpec(mod, id);
    if (spec) seen.set(specKey(spec), id);
  }
  return [...seen.values()];
}

function emaCrossSignal(
  closes: number[],
  fast: number,
  slow: number,
): Int8Array {
  const n = closes.length;
  const ef = emaSeries(closes, fast);
  const es = emaSeries(closes, slow);
  const s = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const a = ef[i];
    const b = es[i];
    if (a == null || b == null) continue;
    s[i] = a > b ? 1 : a < b ? -1 : 0;
  }
  return s;
}

function buildSpecSignal(
  spec: VariantSpec,
  candles: Candle[],
  closes: number[],
  volumes: number[],
): Int8Array {
  switch (spec.kind) {
    case "ema":
      return spec.trend > 0
        ? emaSignal(closes, spec.fast, spec.slow, spec.trend)
        : emaCrossSignal(closes, spec.fast, spec.slow);
    case "rsi":
      return rsiSignal(closes, spec.period, spec.lo, spec.hi);
    case "macd":
      return macdSignal(closes, spec.fast, spec.slow, spec.signal);
    case "bollinger": {
      const base = bollingerSignal(closes, spec.period, spec.mult);
      if (spec.mode === "reversi") return base;
      const inv = new Int8Array(base.length);
      for (let i = 0; i < base.length; i++) inv[i] = -(base[i] ?? 0);
      return inv;
    }
    case "stochastic":
      return stochasticSignal(candles, closes, spec.k, spec.d, spec.lo, spec.hi);
    case "adx":
      return adxSignal(candles, spec.period, spec.threshold);
    case "atr":
      return atrSignal(candles, closes, spec.period, spec.mult);
    case "volume":
      return volumeSignal(closes, volumes, spec.mult, spec.period);
    case "supertrend":
      return supertrendSignal(candles, spec.period, spec.mult);
  }
}

// A signal resolver over one candle set: serves legacy variants from
// the prebuilt map when one is supplied, builds any other variant
// from its parameter spec on demand, and caches everything. Also
// serves the auxiliary series the wide exits need (price-cross exit
// signals and ATR series).
export type SignalResolver = {
  sigOf: (mod: ModuleId, variantId: string) => Int8Array;
  crossSigOf: (kind: "ema" | "boll", param: number) => Int8Array;
  atrOf: (period: number) => Float64Array;
};

function makeSignalResolver(
  candles: Candle[],
  prebuilt?: Map<string, Int8Array>,
): SignalResolver {
  const closes = candles.map((c) => c.c);
  const volumes = candles.map((c) => c.v);
  const cache = new Map<string, Int8Array>(prebuilt);
  const crossCache = new Map<string, Int8Array>();
  const atrCache = new Map<number, Float64Array>();
  const sigOf = (mod: ModuleId, variantId: string): Int8Array => {
    const key = `${mod}:${variantId}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const spec = resolveVariantSpec(mod, variantId);
    if (!spec) throw new Error(`Sinyal hilang: ${mod}:${variantId}`);
    const s = buildSpecSignal(spec, candles, closes, volumes);
    cache.set(key, s);
    return s;
  };
  const crossSigOf = (kind: "ema" | "boll", param: number): Int8Array => {
    const key = `${kind}:${param}`;
    const hit = crossCache.get(key);
    if (hit) return hit;
    const series =
      kind === "ema" ? emaSeries(closes, param) : smaSeries(closes, param);
    const s = new Int8Array(candles.length);
    for (let i = 0; i < candles.length; i++) {
      const v = series[i];
      const c = closes[i] ?? 0;
      if (v == null) continue;
      s[i] = c > v ? 1 : c < v ? -1 : 0;
    }
    crossCache.set(key, s);
    return s;
  };
  const atrOf = (period: number): Float64Array => {
    const hit = atrCache.get(period);
    if (hit) return hit;
    const raw = atrSeries(candles, period);
    const out = new Float64Array(candles.length);
    for (let i = 0; i < candles.length; i++) out[i] = raw[i] ?? 0;
    atrCache.set(period, out);
    return out;
  };
  return { sigOf, crossSigOf, atrOf };
}

// The exit signal + ATR series a stored exit needs when replayed
// through the shared evaluator / dry-run engine. Own-variant
// indicator exits read the configuration's own variant of that
// module (price-vs-line cross for EMA / Bollinger, the variant's own
// signal for RSI / MACD / Supertrend).
function resolveExitInputs(
  resolver: SignalResolver,
  entry: { modules: readonly string[]; variants: Record<string, string> },
  exitCfg: ExitConfig,
): { exitSig: Int8Array | null; atrSeries: Float64Array | null } {
  let exitSig: Int8Array | null = null;
  if (exitCfg.mode === "indicator" && exitCfg.indicator) {
    const ind = exitCfg.indicator;
    if (exitCfg.ownVariant) {
      const spec = resolveVariantSpec(
        ind,
        entry.variants[ind] ?? "std",
      );
      if (spec?.kind === "ema") {
        exitSig = resolver.crossSigOf("ema", spec.slow);
      } else if (spec?.kind === "bollinger") {
        exitSig = resolver.crossSigOf("boll", spec.period);
      } else {
        exitSig = resolver.sigOf(ind, entry.variants[ind] ?? "std");
      }
    } else {
      exitSig = resolver.sigOf(ind, "std");
    }
  }
  let atrSeries: Float64Array | null = null;
  if (exitCfg.atrStopMult != null) {
    let period = 14;
    if (entry.modules.includes("atr")) {
      const spec = resolveVariantSpec(
        "atr",
        entry.variants["atr"] ?? "std",
      );
      if (spec?.kind === "atr") period = spec.period;
    }
    atrSeries = resolver.atrOf(period);
  }
  return { exitSig, atrSeries };
}

// -------------------------------------------------------------- backtest

type Settings = {
  feePct: number; // per position-change side, % of notional
  fundingPctPerDay: number; // flat drag while positioned, % of notional/day
  leverage: number;
  timeframe: Timeframe;
  coin?: CoinId;
};

type EntryConfig = {
  modules: ModuleId[];
  variants: Record<string, string>; // module id → variant id
  entryKey: string; // "rsi:fast+macd:std"
};

type ComboMetrics = {
  comboKey: string; // entryKey + "|" + exitKey
  modules: string[];
  variants: Record<string, string>;
  exit: ExitConfig;
  totalReturn: number;
  apr: number;
  ret2023: number;
  ret2024: number;
  ret2025: number;
  ret2026: number;
  maxDrawdown: number;
  winRate: number;
  trades: number;
  sharpe: number;
  finalEquity: number;
  curve: { t: number; v: number }[];
};

// One closed (or end-of-data still-open) trade of a backtest, as
// recorded by the engines when they run with keepTrades on. pnlPct is
// the equity change over the trade's life (entry equity → exit
// equity), i.e. exactly the quantity the engine's win/loss accounting
// compares — so a trade is a win iff pnlPct > 0 and the list's counts
// always agree with the configuration's stored trades/winRate.
// cumPct is the total equity return (equity − 1) right after the
// trade closed. exitReason: "tp" | "sl" | "signal" | "flat" |
// "indicator" | "grid" | "funding" | "maxhold" | "end" (still open
// at the end of the data, marked at the last close, open = true).
export type TradeRecord = {
  entryTime: number;
  exitTime: number;
  side: string; // "long" | "short" | "lot" (grid) | "basis"
  entryPrice: number;
  exitPrice: number;
  pnlPct: number;
  cumPct: number;
  exitReason: string;
  open: boolean;
};

function entryKeyOf(
  modules: ModuleId[],
  variants: Record<string, string>,
): string {
  return modules.map((m) => `${m}:${variants[m] ?? "std"}`).join("+");
}

function yearReturn(
  curve: number[],
  candles: Candle[],
  year: number,
): number {
  // Equity at the last close before the year starts vs last close in year.
  let startEq: number | null = null;
  let endEq: number | null = null;
  for (let i = 0; i < candles.length; i++) {
    const cd = candles[i];
    if (!cd) continue;
    const y = new Date(cd.t).getUTCFullYear();
    if (y < year) startEq = curve[i] ?? 1;
    if (y === year) endEq = curve[i] ?? 1;
    if (y > year) break;
  }
  if (endEq === null) return 0;
  const base = startEq ?? 1;
  if (base <= 0) return 0;
  return endEq / base - 1;
}

// Precomputed per-candle context shared by every combo evaluation of a
// run: typed price arrays, per-candle simple returns, and the calendar
// year of each candle. Built once per run so the ~2.000 combo
// evaluations over ~136k intraday candles stay cheap.
type CandleCtx = {
  n: number;
  close: Float64Array;
  high: Float64Array;
  low: Float64Array;
  priceRet: Float64Array; // close[i] / close[i-1] − 1 for i ≥ 1
  yearOf: Int16Array;
  yearsSpan: number;
};

function buildCandleCtx(candles: Candle[]): CandleCtx {
  const n = candles.length;
  const close = new Float64Array(n);
  const high = new Float64Array(n);
  const low = new Float64Array(n);
  const priceRet = new Float64Array(n);
  const yearOf = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const cd = candles[i];
    if (!cd) continue;
    close[i] = cd.c;
    high[i] = cd.h;
    low[i] = cd.l;
    priceRet[i] = i > 0 ? cd.c / (candles[i - 1]?.c ?? cd.c) - 1 : 0;
    yearOf[i] = new Date(cd.t).getUTCFullYear();
  }
  const first = candles[0];
  const last = candles[n - 1];
  const yearsSpan =
    first && last
      ? Math.max((last.t - first.t) / (365.25 * DAY_MS), 0.01)
      : 1;
  return { n, close, high, low, priceRet, yearOf, yearsSpan };
}

// Evaluates one entry configuration (its combined vote-sign array,
// precomputed once per entry and shared across exit rules) under one
// exit rule. Semantics are unchanged from the original engine: signals
// at candle i's close set the position from candle i+1; TP/SL are
// checked on candle i+1's high/low against the entry price with the
// stop loss winning ties; costs are the per-side fee on every position
// change plus funding charged pro-rata per candle while positioned.
function runCombo(
  cx: CandleCtx,
  vote: Int8Array,
  exitCfg: ExitConfig,
  exitSignal: Int8Array | null,
  settings: Settings,
  keepCurve: boolean,
  candles: Candle[],
  keepTrades = false,
  atrSeries: Float64Array | null = null,
): Omit<ComboMetrics, "comboKey" | "modules" | "variants" | "exit"> & {
  curve: { t: number; v: number }[];
  // Full per-candle equity series (only when keepCurve) — the
  // combined-portfolio test blends legs candle by candle.
  eqSeries: Float64Array | null;
  // Individual trades (only when keepTrades) — the trade-history
  // replay action reads these; searches leave it empty.
  tradeList: TradeRecord[];
} {
  const n = cx.n;
  const feeRate = settings.feePct / 100;
  // Funding is quoted per day; charge it pro-rata per candle so a 15m
  // scalp held for 8 candles pays 2 hours of funding, not 8 days.
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const fundingRate = settings.fundingPctPerDay / 100 / candlesPerDay;
  const lev = settings.leverage;
  const fundLev = fundingRate * lev;
  const feeLev = feeRate * lev;
  const hasTpSl = exitCfg.tpPct !== null || exitCfg.slPct !== null;
  const mode = exitCfg.mode;
  // Wide-search exit overlays (null on every pre-existing exit).
  const trailAct = exitCfg.trailActPct ?? null;
  const trailDist = exitCfg.trailDistPct ?? null;
  const maxHoldCandles =
    exitCfg.maxHoldDays != null
      ? Math.max(1, Math.round(exitCfg.maxHoldDays * candlesPerDay))
      : null;
  const atrStopMult = exitCfg.atrStopMult ?? null;
  let equity = 1;
  let pos = 0;
  let peak = 1;
  let maxDd = 0;
  let entryEquity = -1; // −1 = no open trade
  let entryPrice = 0;
  let entryIdx = -1; // candle index where the open trade was entered
  let trailPeakPx = 0; // most favorable price since entry (trailing stop)
  let atrStopPx = 0; // fixed ATR stop price for the open trade (0 = none)
  let wins = 0;
  let trades = 0;
  // Welford online mean/variance of per-candle equity returns (Sharpe)
  // — replaces storing every return just to compute mean and stdev.
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const eqCurve = keepCurve ? new Float64Array(n) : null;
  const yearEndEq = new Map<number, number>();

  const tradeList: TradeRecord[] = [];
  let openTrade: {
    entryTime: number;
    side: string;
    entryEquity: number;
  } | null = null;
  const trackPeak = () => {
    if (equity > peak) peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd) maxDd = dd;
    }
  };
  const closeTrade = (
    reason: string,
    exitIdx: number,
    exitPrice: number,
    stillOpen = false,
  ) => {
    if (entryEquity >= 0) {
      trades += 1;
      if (equity > entryEquity) wins += 1;
      if (keepTrades && openTrade) {
        tradeList.push({
          entryTime: openTrade.entryTime,
          exitTime: candles[exitIdx]?.t ?? openTrade.entryTime,
          side: openTrade.side,
          entryPrice,
          exitPrice,
          pnlPct:
            openTrade.entryEquity > 0
              ? equity / openTrade.entryEquity - 1
              : 0,
          cumPct: equity - 1,
          exitReason: reason,
          open: stillOpen,
        });
      }
      entryEquity = -1;
      entryPrice = 0;
      entryIdx = -1;
      trailPeakPx = 0;
      atrStopPx = 0;
      openTrade = null;
    }
  };

  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const prevEq = equity;
      let closedIntraday = false;
      // Intraday TP/SL check on this candle's high/low (SL wins ties).
      // The wide-search overlays share this block: a fixed ATR stop
      // behaves like an SL, and a trailing stop fills at its trailed
      // price; priority on a shared candle is SL/ATR stop first, then
      // TP, then trailing (most conservative first).
      if (
        pos !== 0 &&
        entryEquity >= 0 &&
        (hasTpSl || trailAct !== null || atrStopMult !== null)
      ) {
        const prevClose = cx.close[i - 1] ?? 0;
        if (prevClose > 0) {
          const isLong = pos > 0;
          const tpPrice =
            exitCfg.tpPct === null
              ? null
              : isLong
                ? entryPrice * (1 + exitCfg.tpPct / 100)
                : entryPrice * (1 - exitCfg.tpPct / 100);
          const slPrice =
            exitCfg.slPct === null
              ? null
              : isLong
                ? entryPrice * (1 - exitCfg.slPct / 100)
                : entryPrice * (1 + exitCfg.slPct / 100);
          const hitTp =
            tpPrice !== null &&
            (isLong
              ? (cx.high[i] ?? 0) >= tpPrice
              : (cx.low[i] ?? 0) <= tpPrice);
          const hitSl =
            slPrice !== null &&
            (isLong
              ? (cx.low[i] ?? 0) <= slPrice
              : (cx.high[i] ?? 0) >= slPrice);
          const hitAtr =
            atrStopPx > 0 &&
            (isLong
              ? (cx.low[i] ?? 0) <= atrStopPx
              : (cx.high[i] ?? 0) >= atrStopPx);
          // Trailing stop: track the most favorable extreme first,
          // arm once the gain reaches the activation %, then exit
          // when price gives back the distance % from that extreme.
          let trailStopPx: number | null = null;
          if (trailAct !== null && trailDist !== null) {
            if (isLong) {
              const hi = cx.high[i] ?? 0;
              if (hi > trailPeakPx) trailPeakPx = hi;
              if (
                entryPrice > 0 &&
                trailPeakPx >= entryPrice * (1 + trailAct / 100)
              ) {
                const stop = trailPeakPx * (1 - trailDist / 100);
                if ((cx.low[i] ?? 0) <= stop) trailStopPx = stop;
              }
            } else {
              const lo = cx.low[i] ?? 0;
              if (trailPeakPx === 0 || lo < trailPeakPx) trailPeakPx = lo;
              if (
                entryPrice > 0 &&
                trailPeakPx <= entryPrice * (1 - trailAct / 100)
              ) {
                const stop = trailPeakPx * (1 + trailDist / 100);
                if ((cx.high[i] ?? 0) >= stop) trailStopPx = stop;
              }
            }
          }
          if (hitSl || hitAtr || hitTp || trailStopPx !== null) {
            let exitPrice: number;
            let reason: string;
            if (hitSl) {
              exitPrice = slPrice as number;
              reason = "sl";
            } else if (hitAtr) {
              exitPrice = atrStopPx;
              reason = "atrstop";
            } else if (hitTp) {
              exitPrice = tpPrice as number;
              reason = "tp";
            } else {
              exitPrice = trailStopPx as number;
              reason = "trailing";
            }
            let change = pos * lev * (exitPrice / prevClose - 1) - fundLev;
            if (change < -0.98) change = -0.98;
            equity *= 1 + change;
            equity *= 1 - feeLev; // closing side fee
            closeTrade(reason, i, exitPrice);
            pos = 0;
            closedIntraday = true;
          }
        }
      }
      if (!closedIntraday && pos !== 0) {
        let change = pos * lev * (cx.priceRet[i] ?? 0) - fundLev;
        if (change < -0.98) change = -0.98; // liquidation floor
        equity *= 1 + change;
      }
      const r = prevEq > 0 ? equity / prevEq - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    trackPeak();

    // Target position from today's close signals; applies from tomorrow.
    const voteTarget = vote[i] ?? 0;
    let target: number;
    if (mode === "flat") {
      // A direct flip becomes an exit to flat; re-entry needs a later day.
      target =
        pos !== 0 && voteTarget !== 0 && voteTarget !== pos ? 0 : voteTarget;
    } else if (mode === "indicator") {
      const es = exitSignal ? (exitSignal[i] ?? 0) : 0;
      if (pos !== 0 && ((pos > 0 && es < 0) || (pos < 0 && es > 0))) {
        target = 0; // designated exit indicator fired against the position
      } else if (pos === 0) {
        target = voteTarget;
      } else {
        target = pos; // hold until the exit indicator (or TP/SL) fires
      }
    } else {
      target = voteTarget;
    }
    // Time stop (wide-search overlay): a position held for the max
    // number of candles is closed to flat at this candle's close; a
    // fresh entry may only form from the next candle's signal.
    let maxHoldFired = false;
    if (
      maxHoldCandles !== null &&
      pos !== 0 &&
      entryIdx >= 0 &&
      i - entryIdx >= maxHoldCandles
    ) {
      target = 0;
      maxHoldFired = true;
    }
    if (i < n - 1 && target !== pos) {
      const units = Math.abs(target - pos);
      equity *= 1 - feeLev * units;
      if (pos !== 0) {
        closeTrade(
          maxHoldFired
            ? "maxhold"
            : mode === "flat"
              ? "flat"
              : mode === "indicator"
                ? "indicator"
                : "signal",
          i,
          cx.close[i] ?? 0,
        );
      }
      if (target !== 0) {
        entryEquity = equity;
        entryPrice = cx.close[i] ?? 0;
        entryIdx = i;
        trailPeakPx = entryPrice;
        if (atrStopMult !== null && atrSeries) {
          const a = atrSeries[i] ?? 0;
          atrStopPx =
            a > 0
              ? target > 0
                ? entryPrice - atrStopMult * a
                : entryPrice + atrStopMult * a
              : 0;
        }
        openTrade = {
          entryTime: candles[i]?.t ?? 0,
          side: target > 0 ? "long" : "short",
          entryEquity: equity,
        };
      }
      pos = target;
      trackPeak();
    }
    if (eqCurve) eqCurve[i] = equity;
    // Snapshot equity at each calendar year's last candle for the
    // per-year returns (equivalent to reading the equity curve there).
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y) yearEndEq.set(y, equity);
  }
  // Close any open trade at the end for win-rate accounting; the
  // trade-history record flags it as still open at the last close.
  if (pos !== 0) closeTrade("end", n - 1, cx.close[n - 1] ?? 0, true);

  const totalReturn = equity - 1;
  const apr = equity > 0 ? Math.pow(equity, 1 / cx.yearsSpan) - 1 : -1;

  let sharpe = 0;
  if (retCount > 2 && retM2 > 0) {
    const sd = Math.sqrt(retM2 / retCount);
    if (sd > 0) sharpe = (retMean / sd) * Math.sqrt(365 * candlesPerDay);
  }

  const yearRet = (year: number): number => {
    const end = yearEndEq.get(year);
    if (end === undefined) return 0;
    const base = yearEndEq.get(year - 1) ?? 1;
    if (base <= 0) return 0;
    return end / base - 1;
  };

  let curve: { t: number; v: number }[] = [];
  if (keepCurve && eqCurve) {
    const step = Math.max(1, Math.floor(n / 400));
    for (let i = 0; i < n; i += step) {
      const cd = candles[i];
      if (cd) curve.push({ t: cd.t, v: eqCurve[i] ?? 1 });
    }
    const lastCd = candles[n - 1];
    if (lastCd) curve.push({ t: lastCd.t, v: equity });
  }

  return {
    totalReturn,
    apr,
    ret2023: yearRet(2023),
    ret2024: yearRet(2024),
    ret2025: yearRet(2025),
    ret2026: yearRet(2026),
    maxDrawdown: maxDd,
    winRate: trades > 0 ? wins / trades : 0,
    trades,
    sharpe,
    finalEquity: equity,
    curve,
    eqSeries: eqCurve,
    tradeList,
  };
}

// ------------------------------------------------ selective mode
// The daily regime gate + per-day entry cap described in the header.
// buildDailyGate maps every intraday candle to the regime decided by
// the PREVIOUS UTC day's daily close (no look-ahead): +1 clear
// uptrend, −1 clear downtrend, 0 no clear trend (day blocked).

function buildDailyGate(daily: Candle[], intraday: Candle[]): Int8Array {
  const closes = daily.map((c) => c.c);
  const ema20 = emaSeries(closes, 20);
  const ema50 = emaSeries(closes, 50);
  const { adx } = adxSeries(daily, 14);
  const regime = new Int8Array(daily.length);
  for (let j = 0; j < daily.length; j++) {
    const e20 = ema20[j];
    const e50 = ema50[j];
    const a = adx[j];
    const close = closes[j] ?? 0;
    if (e20 == null || e50 == null || a == null || a <= 20) continue;
    if (close > e50 && e20 > e50) regime[j] = 1;
    else if (close < e50 && e20 < e50) regime[j] = -1;
  }
  const gate = new Int8Array(intraday.length);
  let j = -1; // daily candle applicable to the current intraday day
  for (let i = 0; i < intraday.length; i++) {
    const cd = intraday[i];
    if (!cd) continue;
    const day = Math.floor(cd.t / DAY_MS);
    while (j + 1 < daily.length) {
      const next = daily[j + 1];
      if (!next || Math.floor(next.t / DAY_MS) >= day) break;
      j += 1;
    }
    gate[i] = j >= 0 ? (regime[j] ?? 0) : 0;
  }
  return gate;
}

type SelectiveStats = {
  totalDays: number;
  tradingDays: number;
  flatDays: number;
  gateBlockedDays: number;
  totalEntries: number;
  avgEntriesPerDay: number;
  maxEntriesInDay: number;
  capHitDays: number;
};

type SelectiveMetrics = Omit<
  ComboMetrics,
  "comboKey" | "modules" | "variants" | "exit"
> & {
  curve: { t: number; v: number }[];
  eqSeries: Float64Array | null;
  tradeList: TradeRecord[];
  stats: SelectiveStats;
};

// runCombo under the selective rules: identical cost/TP-SL/exit
// semantics, plus (a) the daily regime gate — gate 0 forces flat and
// a position may only be held/opened in the gate's direction — and
// (b) the per-UTC-day entry cap: opening a position (from flat, or
// flipping) counts one entry against the day the position takes
// effect (the next candle's day); when the cap is reached the entry
// is blocked and the target becomes flat instead.
function runComboSelective(
  cx: CandleCtx,
  vote: Int8Array,
  exitCfg: ExitConfig,
  exitSignal: Int8Array | null,
  settings: Settings,
  keepCurve: boolean,
  candles: Candle[],
  gate: Int8Array,
  maxPerDay: number,
  keepTrades = false,
): SelectiveMetrics {
  const n = cx.n;
  const feeRate = settings.feePct / 100;
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const fundingRate = settings.fundingPctPerDay / 100 / candlesPerDay;
  const lev = settings.leverage;
  const fundLev = fundingRate * lev;
  const feeLev = feeRate * lev;
  const hasTpSl = exitCfg.tpPct !== null || exitCfg.slPct !== null;
  const mode = exitCfg.mode;
  const dayKey = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    dayKey[i] = Math.floor((candles[i]?.t ?? 0) / DAY_MS);
  }
  const entriesByDay = new Map<number, number>();
  const capHitDays = new Set<number>();
  let totalEntries = 0;
  let equity = 1;
  let pos = 0;
  let peak = 1;
  let maxDd = 0;
  let entryEquity = -1;
  let entryPrice = 0;
  let wins = 0;
  let trades = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const eqCurve = keepCurve ? new Float64Array(n) : null;
  const yearEndEq = new Map<number, number>();

  const tradeList: TradeRecord[] = [];
  let openTrade: {
    entryTime: number;
    side: string;
    entryEquity: number;
  } | null = null;
  const trackPeak = () => {
    if (equity > peak) peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd) maxDd = dd;
    }
  };
  const closeTrade = (
    reason: string,
    exitIdx: number,
    exitPrice: number,
    stillOpen = false,
  ) => {
    if (entryEquity >= 0) {
      trades += 1;
      if (equity > entryEquity) wins += 1;
      if (keepTrades && openTrade) {
        tradeList.push({
          entryTime: openTrade.entryTime,
          exitTime: candles[exitIdx]?.t ?? openTrade.entryTime,
          side: openTrade.side,
          entryPrice,
          exitPrice,
          pnlPct:
            openTrade.entryEquity > 0
              ? equity / openTrade.entryEquity - 1
              : 0,
          cumPct: equity - 1,
          exitReason: reason,
          open: stillOpen,
        });
      }
      entryEquity = -1;
      entryPrice = 0;
      openTrade = null;
    }
  };

  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const prevEq = equity;
      let closedIntraday = false;
      if (pos !== 0 && entryEquity >= 0 && hasTpSl) {
        const prevClose = cx.close[i - 1] ?? 0;
        if (prevClose > 0) {
          const isLong = pos > 0;
          const tpPrice =
            exitCfg.tpPct === null
              ? null
              : isLong
                ? entryPrice * (1 + exitCfg.tpPct / 100)
                : entryPrice * (1 - exitCfg.tpPct / 100);
          const slPrice =
            exitCfg.slPct === null
              ? null
              : isLong
                ? entryPrice * (1 - exitCfg.slPct / 100)
                : entryPrice * (1 + exitCfg.slPct / 100);
          const hitTp =
            tpPrice !== null &&
            (isLong
              ? (cx.high[i] ?? 0) >= tpPrice
              : (cx.low[i] ?? 0) <= tpPrice);
          const hitSl =
            slPrice !== null &&
            (isLong
              ? (cx.low[i] ?? 0) <= slPrice
              : (cx.high[i] ?? 0) >= slPrice);
          if (hitTp || hitSl) {
            const exitPrice = hitSl
              ? (slPrice as number)
              : (tpPrice as number);
            let change = pos * lev * (exitPrice / prevClose - 1) - fundLev;
            if (change < -0.98) change = -0.98;
            equity *= 1 + change;
            equity *= 1 - feeLev;
            closeTrade(hitSl ? "sl" : "tp", i, exitPrice);
            pos = 0;
            closedIntraday = true;
          }
        }
      }
      if (!closedIntraday && pos !== 0) {
        let change = pos * lev * (cx.priceRet[i] ?? 0) - fundLev;
        if (change < -0.98) change = -0.98;
        equity *= 1 + change;
      }
      const r = prevEq > 0 ? equity / prevEq - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    trackPeak();

    const voteTarget = vote[i] ?? 0;
    let target: number;
    if (mode === "flat") {
      target =
        pos !== 0 && voteTarget !== 0 && voteTarget !== pos ? 0 : voteTarget;
    } else if (mode === "indicator") {
      const es = exitSignal ? (exitSignal[i] ?? 0) : 0;
      if (pos !== 0 && ((pos > 0 && es < 0) || (pos < 0 && es > 0))) {
        target = 0;
      } else if (pos === 0) {
        target = voteTarget;
      } else {
        target = pos;
      }
    } else {
      target = voteTarget;
    }
    // Regime/quality gate: no clear daily trend → flat; a position
    // may only open or be held in the gate's direction.
    const g = gate[i] ?? 0;
    if (g === 0) target = 0;
    else if (target !== 0 && target !== g) target = 0;

    if (i < n - 1 && target !== pos) {
      if (target !== 0) {
        // Opening a new position (from flat or a flip) counts against
        // the day the position takes effect.
        const day = dayKey[i + 1] ?? dayKey[i] ?? 0;
        const used = entriesByDay.get(day) ?? 0;
        if (used >= maxPerDay) {
          capHitDays.add(day);
          target = 0; // cap reached: exit to / stay flat instead
        } else {
          entriesByDay.set(day, used + 1);
          totalEntries += 1;
        }
      }
      if (target !== pos) {
        const units = Math.abs(target - pos);
        equity *= 1 - feeLev * units;
        if (pos !== 0) {
          closeTrade(
            mode === "flat"
              ? "flat"
              : mode === "indicator"
                ? "indicator"
                : "signal",
            i,
            cx.close[i] ?? 0,
          );
        }
        if (target !== 0) {
          entryEquity = equity;
          entryPrice = cx.close[i] ?? 0;
          openTrade = {
            entryTime: candles[i]?.t ?? 0,
            side: target > 0 ? "long" : "short",
            entryEquity: equity,
          };
        }
        pos = target;
        trackPeak();
      }
    }
    if (eqCurve) eqCurve[i] = equity;
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y) yearEndEq.set(y, equity);
  }
  if (pos !== 0) closeTrade("end", n - 1, cx.close[n - 1] ?? 0, true);

  const totalReturn = equity - 1;
  const apr = equity > 0 ? Math.pow(equity, 1 / cx.yearsSpan) - 1 : -1;
  let sharpe = 0;
  if (retCount > 2 && retM2 > 0) {
    const sd = Math.sqrt(retM2 / retCount);
    if (sd > 0) sharpe = (retMean / sd) * Math.sqrt(365 * candlesPerDay);
  }
  const yearRet = (year: number): number => {
    const end = yearEndEq.get(year);
    if (end === undefined) return 0;
    const base = yearEndEq.get(year - 1) ?? 1;
    if (base <= 0) return 0;
    return end / base - 1;
  };
  let curve: { t: number; v: number }[] = [];
  if (keepCurve && eqCurve) {
    const step = Math.max(1, Math.floor(n / 400));
    for (let i = 0; i < n; i += step) {
      const cd = candles[i];
      if (cd) curve.push({ t: cd.t, v: eqCurve[i] ?? 1 });
    }
    const lastCd = candles[n - 1];
    if (lastCd) curve.push({ t: lastCd.t, v: equity });
  }

  // Per-day statistics: a day is "gate-blocked" when the gate was 0
  // for every candle of that day; a "trading day" had ≥1 entry.
  const allDays = new Set<number>();
  const openDays = new Set<number>();
  for (let i = 0; i < n; i++) {
    const d = dayKey[i] ?? 0;
    allDays.add(d);
    if ((gate[i] ?? 0) !== 0) openDays.add(d);
  }
  let maxEntriesInDay = 0;
  for (const v of entriesByDay.values())
    if (v > maxEntriesInDay) maxEntriesInDay = v;
  const totalDays = allDays.size;
  const tradingDays = entriesByDay.size;
  const stats: SelectiveStats = {
    totalDays,
    tradingDays,
    flatDays: Math.max(totalDays - tradingDays, 0),
    gateBlockedDays: totalDays - openDays.size,
    totalEntries,
    avgEntriesPerDay: totalDays > 0 ? totalEntries / totalDays : 0,
    maxEntriesInDay,
    capHitDays: capHitDays.size,
  };

  return {
    totalReturn,
    apr,
    ret2023: yearRet(2023),
    ret2024: yearRet(2024),
    ret2025: yearRet(2025),
    ret2026: yearRet(2026),
    maxDrawdown: maxDd,
    winRate: trades > 0 ? wins / trades : 0,
    trades,
    sharpe,
    finalEquity: equity,
    curve,
    eqSeries: eqCurve,
    tradeList,
    stats,
  };
}

function runBenchmark(candles: Candle[]): {
  totalReturn: number;
  apr: number;
  ret2023: number;
  ret2024: number;
  ret2025: number;
  ret2026: number;
  maxDrawdown: number;
  curve: { t: number; v: number }[];
} {
  const n = candles.length;
  const firstClose = candles[0]?.c ?? 1;
  const curveArr = candles.map((cd) => cd.c / firstClose);
  let peak = 1;
  let maxDd = 0;
  for (const v of curveArr) {
    if (v > peak) peak = v;
    if (peak > 0) maxDd = Math.min(maxDd, v / peak - 1);
  }
  const finalEquity = curveArr[n - 1] ?? 1;
  const first = candles[0];
  const last = candles[n - 1];
  const years =
    first && last ? Math.max((last.t - first.t) / (365.25 * DAY_MS), 0.01) : 1;
  const step = Math.max(1, Math.floor(n / 400));
  const curve: { t: number; v: number }[] = [];
  for (let i = 0; i < n; i += step) {
    const cd = candles[i];
    if (cd) curve.push({ t: cd.t, v: curveArr[i] ?? 1 });
  }
  if (last) curve.push({ t: last.t, v: finalEquity });
  return {
    totalReturn: finalEquity - 1,
    apr: finalEquity > 0 ? Math.pow(finalEquity, 1 / years) - 1 : -1,
    ret2023: yearReturn(curveArr, candles, 2023),
    ret2024: yearReturn(curveArr, candles, 2024),
    ret2025: yearReturn(curveArr, candles, 2025),
    ret2026: yearReturn(curveArr, candles, 2026),
    maxDrawdown: maxDd,
    curve,
  };
}

// ------------------------------------- alternative strategy families
// The indicator search above only ever tests DIRECTIONAL strategies:
// modules vote long/short and the position follows the vote. After
// thousands of configurations across 11 assets, no directional winner
// survived cross-asset validation, so two NON-directional families
// are tested here instead (the user asked to "coba strategi lain" —
// try a different strategy — while explicitly deferring any paper
// stage, so these are historical backtests like everything else):
//
// GRID — a geometric long grid around an anchor price. Every time the
// close steps down one grid level the strategy buys one lot (fixed
// quote size) at that level; the lot is sold when the close steps
// back up into the level above its buy level, at that level's price —
// exactly one spacing of gross profit per lot, like a real grid's
// paired limit orders. It never predicts direction: it profits from
// oscillation. The grid trails UP only: when the close leaves the
// range at the top, every lot has been sold by construction, so it
// re-anchors at the current price with an empty book (re-anchor count
// reported). At the bottom it does NOT re-anchor — it sits fully
// invested until price returns, and that trapped inventory (plus the
// funding drag on it) is where grid losses actually live; per-lot win
// rate is ~100% by construction whenever the spacing beats the
// round-trip fee, which is why the family's verdict rests on total
// return, drawdown, and per-year returns, not win rate.
// Fills are assumed at the crossed level's price using close-to-close
// level changes; gaps that jump several levels fill each crossed
// level in order. Funding uses the same flat modeled rate as the main
// engine, charged pro-rata per candle on the open inventory value.
// Final equity marks still-open lots at the last close.
//
// BASIS (cash-and-carry funding harvest) — short the perpetual and
// hold an equal spot long, so price exposure cancels (delta-neutral,
// modeled as a perfect hedge: no basis drift, no spot borrow cost).
// The position earns the REAL funding rate: Binance Futures funding
// history from the public Binance Vision archive (8-hourly rates),
// not the flat modeled funding of the main engine. Entry when the
// trailing-24h average funding rate (per 8h) reaches the config's
// threshold; exit when it falls below half the threshold or the max
// hold is reached. Fees are charged on BOTH legs at open and close.
// Because the hedge cancels price moves, this family's equity curve
// is funding minus fees only — small, steady numbers are the honest
// expectation, and a configuration can still lose when funding turns
// negative faster than the exit reacts or fees eat thin funding.

export type GridConfig = {
  key: string;
  spacingPct: number;
  rangePct: number;
  maxLots: number;
  label: string;
  short: string;
};

export type BasisConfig = {
  key: string;
  thresholdPct: number; // average funding per 8h, %
  maxHoldHours: number;
  label: string;
  short: string;
};

// Indonesian decimal comma for server-built labels (0.5 → "0,5").
function fmtPctId(v: number): string {
  return String(Math.round(v * 100) / 100).replace(".", ",");
}

function gridConfig(spacingPct: number, rangePct: number): GridConfig {
  const maxLots = Math.max(2, Math.round(rangePct / spacingPct));
  const range = Math.round(maxLots * spacingPct * 10) / 10;
  return {
    key: `grid-${spacingPct}-${rangePct}`,
    spacingPct,
    rangePct: range,
    maxLots,
    label: `Grid jarak ${fmtPctId(spacingPct)}% · rentang ±${fmtPctId(range)}% (${maxLots} tingkat)`,
    short: `Grid ${fmtPctId(spacingPct)}%/±${fmtPctId(range)}%`,
  };
}

export const GRID_CATALOG: GridConfig[] = [
  gridConfig(0.5, 10),
  gridConfig(0.5, 20),
  gridConfig(1, 10),
  gridConfig(1, 20),
  gridConfig(1, 30),
  gridConfig(2, 20),
  gridConfig(2, 40),
  gridConfig(3, 30),
  gridConfig(5, 50),
  gridConfig(5, 100),
  gridConfig(10, 50),
  gridConfig(10, 100),
];

function basisConfig(thresholdPct: number, maxHoldHours: number): BasisConfig {
  const days = maxHoldHours / 24;
  const holdLabel = days >= 1 ? `${days} hari` : `${maxHoldHours} jam`;
  return {
    key: `basis-${thresholdPct}-${maxHoldHours}`,
    thresholdPct,
    maxHoldHours,
    label:
      thresholdPct === 0
        ? `Basis selalu short selama funding positif · tahan maks ${holdLabel}`
        : `Basis funding ≥ ${fmtPctId(thresholdPct)}%/8 jam · tahan maks ${holdLabel}`,
    short:
      thresholdPct === 0
        ? `Basis selalu · ${holdLabel}`
        : `Basis ≥${fmtPctId(thresholdPct)}% · ${holdLabel}`,
  };
}

export const BASIS_CATALOG: BasisConfig[] = [
  basisConfig(0, 72),
  basisConfig(0, 168),
  basisConfig(0, 720),
  basisConfig(0.03, 72),
  basisConfig(0.03, 168),
  basisConfig(0.03, 720),
  basisConfig(0.05, 72),
  basisConfig(0.05, 168),
  basisConfig(0.05, 720),
  basisConfig(0.1, 72),
  basisConfig(0.1, 168),
  basisConfig(0.1, 720),
];

type FamilyMetrics = {
  totalReturn: number;
  apr: number;
  ret2023: number;
  ret2024: number;
  ret2025: number;
  ret2026: number;
  maxDrawdown: number;
  winRate: number;
  trades: number;
  sharpe: number;
  finalEquity: number;
  curve: { t: number; v: number }[];
  // Full per-candle equity series (only when the engine ran with
  // keepCurve) — the combined-portfolio test blends legs candle by
  // candle.
  eqSeries: Float64Array | null;
  // Individual trades (only when the engine ran with keepTrades).
  tradeList: TradeRecord[];
  stats: Record<string, number>;
};

// Shared metrics tail for the family engines (same definitions as
// runCombo: APR as CAGR over the window, Sharpe from per-candle
// equity returns via Welford, per-year returns from year-end equity
// snapshots).
function familyMetrics(
  cx: CandleCtx,
  candles: Candle[],
  settings: Settings,
  equity: number,
  maxDd: number,
  wins: number,
  trades: number,
  retMean: number,
  retM2: number,
  retCount: number,
  eqCurve: Float64Array | null,
  yearEndEq: Map<number, number>,
  stats: Record<string, number>,
  tradeList: TradeRecord[] = [],
): FamilyMetrics {
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const totalReturn = equity - 1;
  const apr = equity > 0 ? Math.pow(equity, 1 / cx.yearsSpan) - 1 : -1;
  let sharpe = 0;
  if (retCount > 2 && retM2 > 0) {
    const sd = Math.sqrt(retM2 / retCount);
    if (sd > 0) sharpe = (retMean / sd) * Math.sqrt(365 * candlesPerDay);
  }
  const yearRet = (year: number): number => {
    const end = yearEndEq.get(year);
    if (end === undefined) return 0;
    const base = yearEndEq.get(year - 1) ?? 1;
    if (base <= 0) return 0;
    return end / base - 1;
  };
  let curve: { t: number; v: number }[] = [];
  if (eqCurve) {
    const n = cx.n;
    const step = Math.max(1, Math.floor(n / 400));
    for (let i = 0; i < n; i += step) {
      const cd = candles[i];
      if (cd) curve.push({ t: cd.t, v: eqCurve[i] ?? 1 });
    }
    const lastCd = candles[n - 1];
    if (lastCd) curve.push({ t: lastCd.t, v: equity });
  }
  return {
    totalReturn,
    apr,
    ret2023: yearRet(2023),
    ret2024: yearRet(2024),
    ret2025: yearRet(2025),
    ret2026: yearRet(2026),
    maxDrawdown: maxDd,
    winRate: trades > 0 ? wins / trades : 0,
    trades,
    sharpe,
    finalEquity: equity,
    curve,
    eqSeries: eqCurve,
    tradeList,
    stats,
  };
}

function runGrid(
  cx: CandleCtx,
  candles: Candle[],
  cfg: GridConfig,
  settings: Settings,
  keepCurve: boolean,
  keepTrades = false,
): FamilyMetrics {
  const n = cx.n;
  const feeRate = settings.feePct / 100;
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const fundingRate = settings.fundingPctPerDay / 100 / candlesPerDay;
  const lev = settings.leverage;
  const logStep = Math.log(1 + cfg.spacingPct / 100);
  const stats: Record<string, number> = {
    fills: 0,
    buys: 0,
    sells: 0,
    reanchors: 0,
    openLots: 0,
  };

  let anchor = cx.close[0] ?? 0;
  let cash = 1;
  let quotePerLot = lev / cfg.maxLots;
  // Lots are tracked PER GRID LEVEL: the lot bought at level k is
  // sold when price steps up into level k+1, at that level's price —
  // exactly one spacing above its buy price, like a real grid's
  // paired limit orders. (Selling the OLDEST lot at whatever level
  // was crossed instead would misprice every sale after a fall.)
  // All lots at one level share the anchor's level price, so
  // aggregating qty/cost per level is exact.
  const lotsByLevel = new Map<
    number,
    { qty: number; cost: number; buyT: number }
  >();
  const tradeList: TradeRecord[] = [];
  let totalLots = 0;
  let totalQty = 0;
  let curLevel = 0;
  let equity = 1;
  let peak = 1;
  let maxDd = 0;
  let wins = 0;
  let trades = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const eqCurve = keepCurve ? new Float64Array(n) : null;
  const yearEndEq = new Map<number, number>();
  if (eqCurve) eqCurve[0] = 1;

  const levelOf = (price: number): number =>
    anchor > 0 && price > 0
      ? Math.round(Math.log(price / anchor) / logStep)
      : 0;
  const priceAt = (level: number): number =>
    anchor * Math.exp(level * logStep);

  let ruined = false;
  for (let i = 1; i < n; i++) {
    const price = cx.close[i] ?? 0;
    const prevEq = equity;
    // Lot sales of this candle; their cumPct is finalized once this
    // candle's equity is marked (after any same-candle buys).
    const freshTrades: TradeRecord[] = [];
    if (price > 0 && anchor > 0) {
      // Flat modeled funding on the open inventory, pro-rata per candle.
      if (totalQty > 0 && fundingRate > 0) {
        cash -= totalQty * price * fundingRate;
      }
      const target = levelOf(price);
      // Stepped up into level m: sell the lot bought at level m−1,
      // at level m's price (one spacing above its buy price).
      while (curLevel < target) {
        const m = curLevel + 1;
        const lot = lotsByLevel.get(m - 1);
        if (lot) {
          const netIn = lot.qty * priceAt(m) * (1 - feeRate);
          cash += netIn;
          totalQty -= lot.qty;
          totalLots -= 1;
          lotsByLevel.delete(m - 1);
          trades += 1;
          if (netIn > lot.cost) wins += 1;
          if (keepTrades) {
            freshTrades.push({
              entryTime: lot.buyT,
              exitTime: candles[i]?.t ?? lot.buyT,
              side: "lot",
              entryPrice: priceAt(m - 1),
              exitPrice: priceAt(m),
              pnlPct: lot.cost > 0 ? netIn / lot.cost - 1 : 0,
              cumPct: 0,
              exitReason: "grid",
              open: false,
            });
          }
          stats.fills = (stats.fills ?? 0) + 1;
          stats.sells = (stats.sells ?? 0) + 1;
        }
        curLevel = m;
      }
      // Stepped down into level m: buy one lot at level m's price if
      // that level is empty, the lot cap is not reached, and the cash
      // covers it.
      while (curLevel > target) {
        const m = curLevel - 1;
        const buyPrice = priceAt(m);
        const cost = quotePerLot * (1 + feeRate);
        if (
          !lotsByLevel.has(m) &&
          totalLots < cfg.maxLots &&
          buyPrice > 0 &&
          cash >= cost
        ) {
          cash -= cost;
          const qty = quotePerLot / buyPrice;
          lotsByLevel.set(m, { qty, cost, buyT: candles[i]?.t ?? 0 });
          totalQty += qty;
          totalLots += 1;
          stats.fills = (stats.fills ?? 0) + 1;
          stats.buys = (stats.buys ?? 0) + 1;
        }
        curLevel = m;
      }
      equity = cash + totalQty * price;
      if (keepTrades) {
        for (const t of freshTrades) {
          t.cumPct = equity - 1;
          tradeList.push(t);
        }
      }
      // Trailing-up re-anchor: the close left the range at the TOP.
      // By construction every lot has then been sold (each lot's
      // target level was crossed), so the grid re-centers at the
      // current price with an empty book and a re-sized lot quote.
      // At the BOTTOM there is deliberately no re-anchor: the grid
      // sits fully invested until price returns into the range —
      // that trapped inventory is the family's real risk.
      if (target > cfg.maxLots && totalLots === 0 && equity > 0) {
        anchor = price;
        curLevel = 0;
        quotePerLot = (equity * lev) / cfg.maxLots;
        stats.reanchors = (stats.reanchors ?? 0) + 1;
      }
      if (equity <= 0) {
        equity = 0;
        ruined = true;
      }
    }
    if (equity > peak) peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd) maxDd = dd;
    }
    const r = prevEq > 0 ? equity / prevEq - 1 : 0;
    retCount += 1;
    const delta = r - retMean;
    retMean += delta / retCount;
    retM2 += delta * (r - retMean);
    if (eqCurve) eqCurve[i] = equity;
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y)
      yearEndEq.set(y, equity);
    if (ruined) {
      // Liquidated: the remaining candles stay at zero equity.
      for (let j = i + 1; j < n; j++) {
        if (eqCurve) eqCurve[j] = 0;
        const yj = cx.yearOf[j] ?? 0;
        if (j === n - 1 || (cx.yearOf[j + 1] ?? 0) !== yj)
          yearEndEq.set(yj, 0);
      }
      break;
    }
  }
  stats.openLots = totalLots;
  return familyMetrics(
    cx,
    candles,
    settings,
    equity,
    maxDd,
    wins,
    trades,
    retMean,
    retM2,
    retCount,
    eqCurve,
    yearEndEq,
    stats,
    tradeList,
  );
}

// Real funding-rate history from the Binance Vision futures archive
// (monthly ZIPs + daily ZIPs for the current month, same layout as
// the kline archives). CSV columns: calc_time (ms), funding interval
// hours, last_funding_rate (a fraction, e.g. 0.0001 = 0,01%). The
// header row is skipped by the numeric guards.
async function fetchFundingRates(
  fetchCsv: FetchCsv,
  coin: CoinDef,
): Promise<{ t: number; rate: number }[]> {
  const base = "https://data.binance.vision/data/futures/um";
  const sym = coin.binanceSymbol;
  const byTime = new Map<number, number>();
  const parse = (text: string): void => {
    for (const line of text.split("\n")) {
      if (!line) continue;
      const p = line.split(",");
      const t = Number(p[0]);
      const rate = Number(p[2]);
      if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(rate)) continue;
      byTime.set(t, rate);
    }
  };
  const now = new Date();
  const months: string[] = [];
  const startDate = new Date(coin.startMs);
  const monthCur = new Date(
    Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1),
  );
  const currentMonthStart = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    1,
  );
  while (monthCur.getTime() < currentMonthStart) {
    months.push(
      `${monthCur.getUTCFullYear()}-${String(monthCur.getUTCMonth() + 1).padStart(2, "0")}`,
    );
    monthCur.setUTCMonth(monthCur.getUTCMonth() + 1);
  }
  await mapPool(months, 6, async (ym) => {
    const csv = await fetchCsv(
      `${base}/monthly/fundingRate/${sym}/${sym}-fundingRate-${ym}.zip`,
    );
    if (csv) parse(csv);
  });
  const days: string[] = [];
  const dayCur = new Date(currentMonthStart);
  const todayStart = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  while (dayCur.getTime() < todayStart) {
    days.push(dayCur.toISOString().slice(0, 10));
    dayCur.setUTCDate(dayCur.getUTCDate() + 1);
  }
  await mapPool(days, 6, async (d) => {
    const csv = await fetchCsv(
      `${base}/daily/fundingRate/${sym}/${sym}-fundingRate-${d}.zip`,
    );
    if (csv) parse(csv);
  });
  return [...byTime.entries()]
    .map(([t, rate]) => ({ t, rate }))
    .sort((a, b) => a.t - b.t);
}

function runBasis(
  cx: CandleCtx,
  candles: Candle[],
  funding: { t: number; rate: number }[],
  cfg: BasisConfig,
  settings: Settings,
  keepCurve: boolean,
  keepTrades = false,
): FamilyMetrics {
  const n = cx.n;
  const feeRate = settings.feePct / 100;
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const candleMs = DAY_MS / candlesPerDay;
  const lev = settings.leverage;
  const threshold = cfg.thresholdPct / 100;
  const exitThreshold = threshold / 2;
  const maxHoldCandles = Math.max(
    1,
    Math.round((cfg.maxHoldHours * 3_600_000) / candleMs),
  );
  const windowCandles = Math.max(1, Math.round(DAY_MS / candleMs)); // trailing 24h

  // Funding settled during candle i: events with timestamps in
  // (candles[i-1].t, candles[i].t] — a position decided at the close
  // of candle i−1 earns exactly these, mirroring runCombo's timing.
  const fundAt = new Float64Array(n);
  {
    let p = 0;
    for (let i = 0; i < n; i++) {
      const start =
        i === 0 ? (candles[0]?.t ?? 0) - candleMs : (candles[i - 1]?.t ?? 0);
      const end = candles[i]?.t ?? 0;
      let sum = 0;
      while (p < funding.length && (funding[p]?.t ?? Infinity) <= end) {
        const f = funding[p];
        if (f && f.t > start) sum += f.rate;
        p += 1;
      }
      fundAt[i] = sum;
    }
  }
  // Trailing-24h average funding per 8h = (24h sum of rates) / 3.
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = (prefix[i] ?? 0) + (fundAt[i] ?? 0);
  const trailingAvg8h = (i: number): number => {
    const from = Math.max(0, i - windowCandles + 1);
    return ((prefix[i + 1] ?? 0) - (prefix[from] ?? 0)) / 3;
  };

  let equity = 1;
  let inPos = false;
  let heldCandles = 0;
  let entryEquity = -1;
  const tradeList: TradeRecord[] = [];
  let openPos: { entryTime: number; entryPrice: number } | null = null;
  let wins = 0;
  let trades = 0;
  let peak = 1;
  let maxDd = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  let fundingCollected = 0;
  let candlesInPos = 0;
  const eqCurve = keepCurve ? new Float64Array(n) : null;
  const yearEndEq = new Map<number, number>();

  for (let i = 0; i < n; i++) {
    const prevEq = equity;
    if (i > 0 && inPos) {
      // Delta-neutral: price moves cancel between the short perp
      // and the spot long; only the settled funding moves equity.
      const f = (fundAt[i] ?? 0) * lev;
      fundingCollected += f;
      equity *= 1 + f;
      if (equity < 0.01) equity = 0.01;
      heldCandles += 1;
      candlesInPos += 1;
    }
    // Decision at close i, effective from candle i+1. Fees apply to
    // both legs (perp + spot) on open and on close.
    if (i < n - 1) {
      const avg = trailingAvg8h(i);
      if (!inPos && avg >= threshold && avg > 0) {
        equity *= 1 - 2 * feeRate * lev;
        inPos = true;
        heldCandles = 0;
        entryEquity = equity;
        openPos = {
          entryTime: candles[i]?.t ?? 0,
          entryPrice: cx.close[i] ?? 0,
        };
      } else if (
        inPos &&
        (avg < exitThreshold || heldCandles >= maxHoldCandles)
      ) {
        equity *= 1 - 2 * feeRate * lev;
        inPos = false;
        trades += 1;
        if (entryEquity >= 0 && equity > entryEquity) wins += 1;
        if (keepTrades && openPos && entryEquity >= 0) {
          tradeList.push({
            entryTime: openPos.entryTime,
            exitTime: candles[i]?.t ?? openPos.entryTime,
            side: "basis",
            entryPrice: openPos.entryPrice,
            exitPrice: cx.close[i] ?? 0,
            pnlPct: entryEquity > 0 ? equity / entryEquity - 1 : 0,
            cumPct: equity - 1,
            exitReason:
              heldCandles >= maxHoldCandles ? "maxhold" : "funding",
            open: false,
          });
        }
        entryEquity = -1;
        openPos = null;
      }
    }
    // Returns are recorded AFTER every equity change of this candle
    // (funding and decision fees alike): for this family the fees are
    // a first-order return driver, and recording them between
    // candles would hide them from the Sharpe/drawdown statistics.
    if (i > 0) {
      const r = prevEq > 0 ? equity / prevEq - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    if (equity > peak) peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd) maxDd = dd;
    }
    if (eqCurve) eqCurve[i] = equity;
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y)
      yearEndEq.set(y, equity);
  }
  // A position still open at the end counts as a closed trade for
  // win-rate accounting, marked at the final equity (no exit fee —
  // disclosed simplification, same spirit as runCombo's end close).
  if (inPos) {
    trades += 1;
    if (entryEquity >= 0 && equity > entryEquity) wins += 1;
    if (keepTrades && openPos) {
      const lastCd = candles[n - 1];
      tradeList.push({
        entryTime: openPos.entryTime,
        exitTime: lastCd?.t ?? openPos.entryTime,
        side: "basis",
        entryPrice: openPos.entryPrice,
        exitPrice: lastCd?.c ?? 0,
        pnlPct:
          entryEquity > 0 ? equity / entryEquity - 1 : 0,
        cumPct: equity - 1,
        exitReason: "end",
        open: true,
      });
    }
  }
  return familyMetrics(
    cx,
    candles,
    settings,
    equity,
    maxDd,
    wins,
    trades,
    retMean,
    retM2,
    retCount,
    eqCurve,
    yearEndEq,
    {
      fundingCollected,
      positionTimePct: n > 0 ? candlesInPos / n : 0,
    },
    tradeList,
  );
}

// --------------------------------------- combined portfolio test
// The user asked for "something profitable in any situation". No such
// single strategy exists, and the page says so plainly; the closest
// honest construction is a PORTFOLIO: capital split across engines
// that earn from different market "weather" — basis (funding income,
// direction-neutral), the wide grid (oscillation harvest), and the
// best trend configuration from the current search snapshot
// (directional). runPortfolio replays the three winning legs on one
// candle grid and blends their equity series with static weights
// (split once at the start, never rebalanced), for four allocation
// presets. The blend is a plain weighted sum of the legs' equity
// curves: each sleeve compounds on its own, exactly like three
// separate sub-accounts. Per-year returns and max drawdown of the
// blend are reported next to each leg alone, so the user can see in
// which years the combination stayed green and where it still bled.
// Backtest only — no paper, no live execution.

export type PortfolioLegId = "basis" | "grid" | "trend";

// One leg of the portfolio, evaluated on the portfolio's full candle
// grid with its full equity series attached.
type PortfolioLegEval = {
  leg: PortfolioLegId;
  configKey: string;
  label: string;
  short: string;
  params: Record<string, number | string>;
  modules: string[];
  variants: Record<string, string>;
  exit: ExitJson | null;
  totalReturn: number;
  apr: number;
  ret2023: number;
  ret2024: number;
  ret2025: number;
  ret2026: number;
  maxDrawdown: number;
  winRate: number;
  trades: number;
  sharpe: number;
  finalEquity: number;
  curve: { t: number; v: number }[];
  series: Float64Array;
};

const PORTFOLIO_PRESETS: {
  key: string;
  label: string;
  weights: Record<PortfolioLegId, number>;
}[] = [
  {
    key: "seimbang",
    label: "Seimbang — modal dibagi rata ke tiga mesin",
    weights: { basis: 1 / 3, grid: 1 / 3, trend: 1 / 3 },
  },
  {
    key: "basis-berat",
    label: "Basis berat — penghasilan funding jadi jangkar (50%)",
    weights: { basis: 0.5, grid: 0.25, trend: 0.25 },
  },
  {
    key: "grid-berat",
    label: "Grid berat — panen osilasi jadi jangkar (50%)",
    weights: { basis: 0.25, grid: 0.5, trend: 0.25 },
  },
  {
    key: "tren-berat",
    label: "Tren berat — mesin arah jadi jangkar (50%)",
    weights: { basis: 0.25, grid: 0.25, trend: 0.5 },
  },
];

// Weighted sum of leg equity series (weights already renormalized to
// sum to 1 over the available legs), with the same metrics tail as
// the family engines. Win rate is meaningless for a blend, so wins
// stay 0; trades carries the legs' total trade count as an activity
// indicator only.
function combineLegSeries(
  cx: CandleCtx,
  candles: Candle[],
  settings: Settings,
  parts: { series: Float64Array; weight: number }[],
  totalTrades: number,
): FamilyMetrics {
  const n = cx.n;
  const combined = new Float64Array(n);
  let peak = 1;
  let maxDd = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const yearEndEq = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (const p of parts) v += p.weight * (p.series[i] ?? 0);
    combined[i] = v;
    if (v > peak) peak = v;
    if (peak > 0) {
      const dd = v / peak - 1;
      if (dd < maxDd) maxDd = dd;
    }
    if (i > 0) {
      const prev = combined[i - 1] ?? 0;
      const r = prev > 0 ? v / prev - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    const y = cx.yearOf[i] ?? 0;
    if (i === n - 1 || (cx.yearOf[i + 1] ?? 0) !== y)
      yearEndEq.set(y, v);
  }
  return familyMetrics(
    cx,
    candles,
    settings,
    combined[n - 1] ?? 1,
    maxDd,
    0,
    totalTrades,
    retMean,
    retM2,
    retCount,
    combined,
    yearEndEq,
    {},
  );
}

// ------------------------------------------------------- search machinery
// An evaluator owns one candle grid's variant signals, caches combined
// vote arrays per entry configuration, and dedupes evaluations by
// full key (entry|exit) so overlapping searches never recompute.

function stdVariants(): Record<string, string> {
  const rec: Record<string, string> = {};
  for (const m of MODULE_IDS) rec[m] = "std";
  return rec;
}

function makeEntry(
  modules: ModuleId[],
  variants: Record<string, string>,
): EntryConfig {
  return { modules, variants, entryKey: entryKeyOf(modules, variants) };
}

type Evaluator = {
  sigOf: (mod: ModuleId, variant: string) => Int8Array;
  voteOf: (entry: EntryConfig) => Int8Array;
  evaluated: Map<string, ComboMetrics>;
  evalEntry: (entry: EntryConfig, exitCfg: ExitConfig) => ComboMetrics;
  evalVote: (
    key: string,
    vote: Int8Array,
    exitCfg: ExitConfig,
    entry: EntryConfig,
  ) => ComboMetrics;
};

function makeEvaluator(
  cx: CandleCtx,
  variantSignals: Map<string, Int8Array>,
  candles: Candle[],
  settings: Settings,
  resolver?: SignalResolver,
): Evaluator {
  const evaluated = new Map<string, ComboMetrics>();
  const sigOf = (mod: ModuleId, variant: string): Int8Array => {
    const s = variantSignals.get(`${mod}:${variant}`);
    if (!s) throw new Error(`Sinyal hilang: ${mod}:${variant}`);
    return s;
  };
  const voteCache = new Map<string, Int8Array>();
  const voteOf = (entry: EntryConfig): Int8Array => {
    const hit = voteCache.get(entry.entryKey);
    if (hit) return hit;
    const sigs = entry.modules.map((m) =>
      sigOf(m, entry.variants[m] ?? "std"),
    );
    const vote = new Int8Array(cx.n);
    for (let i = 0; i < cx.n; i++) {
      let sum = 0;
      for (const sg of sigs) sum += sg[i] ?? 0;
      vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
    }
    voteCache.set(entry.entryKey, vote);
    return vote;
  };
  const evalVote = (
    key: string,
    vote: Int8Array,
    exitCfg: ExitConfig,
    entry: EntryConfig,
  ): ComboMetrics => {
    const fullKey = `${key}|${exitCfg.key}`;
    const cached = evaluated.get(fullKey);
    if (cached) return cached;
    let exitSig: Int8Array | null = null;
    let atrSeries: Float64Array | null = null;
    if (resolver) {
      // Full resolution: own-variant indicator exits and ATR stops
      // (wide-search configurations) resolve through the spec system;
      // legacy exits resolve to exactly what the branch below did.
      const inputs = resolveExitInputs(resolver, entry, exitCfg);
      exitSig = inputs.exitSig;
      atrSeries = inputs.atrSeries;
    } else if (exitCfg.mode === "indicator" && exitCfg.indicator) {
      exitSig = sigOf(exitCfg.indicator, "std");
    }
    const m = runCombo(
      cx,
      vote,
      exitCfg,
      exitSig,
      settings,
      false,
      candles,
      false,
      atrSeries,
    );
    const full: ComboMetrics = {
      comboKey: fullKey,
      modules: entry.modules,
      variants: entry.variants,
      exit: exitCfg,
      ...m,
    };
    evaluated.set(fullKey, full);
    return full;
  };
  const evalEntry = (entry: EntryConfig, exitCfg: ExitConfig): ComboMetrics =>
    evalVote(entry.entryKey, voteOf(entry), exitCfg, entry);
  return { sigOf, voteOf, evaluated, evalEntry, evalVote };
}

function allSubsetsOf(mods: readonly ModuleId[]): ModuleId[][] {
  const out: ModuleId[][] = [];
  const total = 1 << mods.length;
  for (let mask = 1; mask < total; mask++) {
    const sub: ModuleId[] = [];
    for (let b = 0; b < mods.length; b++) {
      if (mask & (1 << b)) {
        const id = mods[b];
        if (id) sub.push(id);
      }
    }
    out.push(sub);
  }
  return out;
}

function variantAssignments(
  mods: ModuleId[],
): Record<string, string>[] {
  let assignments: Record<string, string>[] = [{}];
  for (const m of mods) {
    const next: Record<string, string>[] = [];
    for (const a of assignments) {
      for (const v of VARIANT_CATALOG[m]) {
        next.push({ ...a, [m]: v.id });
      }
    }
    assignments = next;
  }
  return assignments;
}

// Stage-A scope: every module subset with standard parameters, plus
// every parameter-variant combination for subsets of size 1 and 2.
function stageAEntries(): EntryConfig[] {
  const out: EntryConfig[] = [];
  for (const mods of allSubsetsOf(MODULE_IDS)) {
    if (mods.length <= 2) {
      for (const a of variantAssignments(mods)) {
        out.push(makeEntry(mods, { ...stdVariants(), ...a }));
      }
    } else {
      out.push(makeEntry(mods, stdVariants()));
    }
  }
  return out;
}

// The staged exhaustive search (stages A/B/C as documented at the top
// of this file). Stage scope is identical on every timeframe.
function runStagedSearch(
  ev: Evaluator,
  exitCatalog: ExitConfig[],
): { stageA: number; stageB: number; stageC: number } {
  // ---- Stage A
  let stageA = 0;
  {
    const before = ev.evaluated.size;
    for (const entry of stageAEntries()) ev.evalEntry(entry, FLIP_EXIT);
    stageA = ev.evaluated.size - before;
  }

  // ---- Stage B: variant cross-products for the 30 best module subsets.
  const stageBTop = 30;
  const stageCTop = 20;
  let stageB = 0;
  {
    const bestPerSet = new Map<string, ComboMetrics>();
    for (const c of ev.evaluated.values()) {
      const setKey = c.modules.join("+");
      const cur = bestPerSet.get(setKey);
      if (!cur || c.apr > cur.apr) bestPerSet.set(setKey, c);
    }
    const topSets = [...bestPerSet.values()]
      .sort((a, b) => b.apr - a.apr)
      .slice(0, stageBTop);
    for (const seed of topSets) {
      const mods = seed.modules as ModuleId[];
      const before = ev.evaluated.size;
      const fullCross = Math.pow(3, mods.length);
      if (fullCross <= 243) {
        for (const a of variantAssignments(mods)) {
          ev.evalEntry(
            makeEntry(mods, { ...stdVariants(), ...a }),
            FLIP_EXIT,
          );
        }
      } else {
        // Coordinate descent from the seed assignment.
        let current: Record<string, string> = { ...seed.variants };
        let currentBest = ev.evalEntry(
          makeEntry(mods, { ...stdVariants(), ...current }),
          FLIP_EXIT,
        );
        for (let pass = 0; pass < 3; pass++) {
          let improved = false;
          for (const m of mods) {
            for (const v of VARIANT_CATALOG[m]) {
              if (v.id === (current[m] ?? "std")) continue;
              const trial = { ...current, [m]: v.id };
              const res = ev.evalEntry(
                makeEntry(mods, { ...stdVariants(), ...trial }),
                FLIP_EXIT,
              );
              if (res.apr > currentBest.apr) {
                current = trial;
                currentBest = res;
                improved = true;
              }
            }
          }
          if (!improved) break;
        }
      }
      stageB += ev.evaluated.size - before;
    }
  }

  // ---- Stage C: every exit rule for the 20 best entry configurations.
  let stageC = 0;
  {
    const bestEntries = [...ev.evaluated.values()]
      .sort((a, b) => b.apr - a.apr)
      .slice(0, stageCTop);
    for (const seed of bestEntries) {
      const before = ev.evaluated.size;
      const entry = makeEntry(seed.modules as ModuleId[], seed.variants);
      for (const exitCfg of exitCatalog) {
        if (exitCfg.key === FLIP_EXIT.key) continue;
        ev.evalEntry(entry, exitCfg);
      }
      stageC += ev.evaluated.size - before;
    }
  }

  return { stageA, stageB, stageC };
}

// ============================================================ wide search
// Pencarian Luas (2026-11-21): the user's demand for variation at
// scale — single indicators with wide parameter grids, 2/3/4-module
// combinations with every module's parameters moving independently
// (full Cartesian product), sizes 5–9 on a reduced 2-core + legacy-std
// variant list, and a 31-rule exit grid. ONE deterministic generator
// is the single source of truth for what "planned" means; a run is
// complete exactly when combos_executed == combos_planned from that
// generator. Execution is chunked and resumable (cursor + counters on
// the run row); a calibration sample measured on the real engine
// decides single-stage (full window) vs two-stage (all pairs on
// 2023–2024, survivors re-evaluated on the full window).

const VARIANT_IDS_BY_SIZE: Record<number, Record<ModuleId, string[]>> =
  (() => {
    const out: Record<number, Record<ModuleId, string[]>> = {};
    for (let size = 1; size <= 9; size++) {
      const rec = {} as Record<ModuleId, string[]>;
      for (const m of MODULE_IDS) rec[m] = variantIdsForSize(m, size);
      out[size] = rec;
    }
    return out;
  })();

function combinationsOf(mods: readonly ModuleId[], k: number): ModuleId[][] {
  const out: ModuleId[][] = [];
  const idx: number[] = [];
  const walk = (start: number) => {
    if (idx.length === k) {
      out.push(idx.map((i) => mods[i] as ModuleId));
      return;
    }
    for (let i = start; i < mods.length; i++) {
      idx.push(i);
      walk(i + 1);
      idx.pop();
    }
  };
  walk(0);
  return out;
}

type SubsetMeta = {
  modules: ModuleId[];
  radices: number[];
  tupleCount: number;
  exits: ExitConfig[];
};

type GenSizeMeta = { subsets: SubsetMeta[]; entries: number };

const GEN_META: { sizes: GenSizeMeta[]; totalEntries: number } = (() => {
  const sizes: GenSizeMeta[] = [{ subsets: [], entries: 0 }];
  let totalEntries = 0;
  for (let size = 1; size <= 9; size++) {
    const subsets: SubsetMeta[] = combinationsOf(MODULE_IDS, size).map(
      (modules) => {
        const radices = modules.map(
          (m) => (VARIANT_IDS_BY_SIZE[size] as Record<ModuleId, string[]>)[m].length,
        );
        const tupleCount = radices.reduce((a, b) => a * b, 1);
        return {
          modules,
          radices,
          tupleCount,
          exits: wideExitsForEntry(modules),
        };
      },
    );
    const entries = subsets.reduce((a, s) => a + s.tupleCount, 0);
    sizes.push({ subsets, entries });
    totalEntries += entries;
  }
  return { sizes, totalEntries };
})();

function categoryOfSize(size: number): number {
  return size >= 5 ? 5 : size;
}

// Planned (entry, exit) pairs per category, straight from the
// generator — never a second hand-written formula.
function widePlanCounts(): {
  perCategory: Record<string, number>;
  totalPairs: number;
  totalEntries: number;
} {
  const perCategory: Record<string, number> = {
    "1": 0,
    "2": 0,
    "3": 0,
    "4": 0,
    "5": 0,
  };
  let totalPairs = 0;
  for (let size = 1; size <= 9; size++) {
    const cat = String(categoryOfSize(size));
    const sizeMeta = GEN_META.sizes[size];
    if (!sizeMeta) continue;
    for (const sub of sizeMeta.subsets) {
      const pairs = sub.tupleCount * sub.exits.length;
      perCategory[cat] = (perCategory[cat] ?? 0) + pairs;
      totalPairs += pairs;
    }
  }
  return { perCategory, totalPairs, totalEntries: GEN_META.totalEntries };
}

type WideEntryRef = {
  index: number;
  size: number;
  modules: ModuleId[];
  variants: Record<string, string>;
  exits: ExitConfig[];
};

type WideIterState = {
  size: number;
  subsetIdx: number;
  digits: number[];
  index: number;
  done: boolean;
};

function wideStateAt(index: number): WideIterState {
  let rem = index;
  for (let size = 1; size <= 9; size++) {
    const sizeMeta = GEN_META.sizes[size];
    if (!sizeMeta) continue;
    if (rem >= sizeMeta.entries) {
      rem -= sizeMeta.entries;
      continue;
    }
    for (let s = 0; s < sizeMeta.subsets.length; s++) {
      const sub = sizeMeta.subsets[s];
      if (!sub) continue;
      if (rem >= sub.tupleCount) {
        rem -= sub.tupleCount;
        continue;
      }
      const digits = new Array<number>(sub.radices.length).fill(0);
      for (let j = sub.radices.length - 1; j >= 0; j--) {
        const radix = sub.radices[j] ?? 1;
        digits[j] = rem % radix;
        rem = Math.floor(rem / radix);
      }
      return { size, subsetIdx: s, digits, index, done: false };
    }
  }
  return { size: 9, subsetIdx: 0, digits: [], index, done: true };
}

function wideEntryFromState(st: WideIterState): WideEntryRef {
  const sizeMeta = GEN_META.sizes[st.size];
  const sub = sizeMeta?.subsets[st.subsetIdx];
  if (!sub) throw new Error("Generator wide: subset hilang.");
  const ids = VARIANT_IDS_BY_SIZE[st.size] as Record<ModuleId, string[]>;
  const variants: Record<string, string> = {};
  sub.modules.forEach((m, j) => {
    const list = ids[m];
    variants[m] = list[st.digits[j] ?? 0] ?? list[0] ?? "std";
  });
  return {
    index: st.index,
    size: st.size,
    modules: sub.modules,
    variants,
    exits: sub.exits,
  };
}

function wideStateAdvance(st: WideIterState): void {
  st.index += 1;
  const sizeMeta = GEN_META.sizes[st.size];
  const sub = sizeMeta?.subsets[st.subsetIdx];
  if (!sub) {
    st.done = true;
    return;
  }
  for (let j = st.digits.length - 1; j >= 0; j--) {
    st.digits[j] = (st.digits[j] ?? 0) + 1;
    if ((st.digits[j] ?? 0) < (sub.radices[j] ?? 1)) return;
    st.digits[j] = 0;
  }
  st.subsetIdx += 1;
  if (sizeMeta && st.subsetIdx < sizeMeta.subsets.length) {
    const next = sizeMeta.subsets[st.subsetIdx];
    st.digits = new Array<number>(next?.radices.length ?? 0).fill(0);
    return;
  }
  st.size += 1;
  st.subsetIdx = 0;
  if (st.size > 9) {
    st.done = true;
    return;
  }
  const nextMeta = GEN_META.sizes[st.size];
  const first = nextMeta?.subsets[0];
  st.digits = new Array<number>(first?.radices.length ?? 0).fill(0);
}

// Window context for the wide simulator: price arrays over the candle
// slice [0, end), precomputed year-end marks, and the slice's own
// year span (stage-A windows annualize over their own span).
type WideCtx = {
  n: number;
  close: Float64Array;
  high: Float64Array;
  low: Float64Array;
  priceRet: Float64Array;
  isYearEnd: Uint8Array;
  yearIdx: Int8Array; // 0..3 for 2023..2026, −1 otherwise
  yearsSpan: number;
  candlesPerDay: number;
};

function buildWideCtx(
  candles: Candle[],
  end: number,
  candlesPerDay: number,
): WideCtx {
  const n = Math.min(end, candles.length);
  const close = new Float64Array(n);
  const high = new Float64Array(n);
  const low = new Float64Array(n);
  const priceRet = new Float64Array(n);
  const isYearEnd = new Uint8Array(n);
  const yearIdx = new Int8Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const cd = candles[i];
    if (!cd) continue;
    close[i] = cd.c;
    high[i] = cd.h;
    low[i] = cd.l;
    priceRet[i] = i > 0 ? cd.c / (candles[i - 1]?.c ?? cd.c) - 1 : 0;
    const y = new Date(cd.t).getUTCFullYear();
    yearIdx[i] = y >= 2023 && y <= 2026 ? y - 2023 : -1;
    const next = candles[i + 1];
    if (i === n - 1 || !next || new Date(next.t).getUTCFullYear() !== y) {
      isYearEnd[i] = 1;
    }
  }
  const first = candles[0];
  const last = candles[n - 1];
  const yearsSpan =
    first && last
      ? Math.max((last.t - first.t) / (365.25 * DAY_MS), 0.01)
      : 1;
  return {
    n,
    close,
    high,
    low,
    priceRet,
    isYearEnd,
    yearIdx,
    yearsSpan,
    candlesPerDay,
  };
}

type WideMetrics = {
  totalReturn: number;
  apr: number;
  ret2023: number;
  ret2024: number;
  ret2025: number;
  ret2026: number;
  maxDrawdown: number;
  winRate: number;
  trades: number;
  sharpe: number;
  finalEquity: number;
};

// The wide simulator: accounting identical to runCombo (same fee /
// funding / liquidation-floor / TP-SL-tie / win-loss rules, including
// the trailing, time-stop, and ATR-stop overlays), written as one
// tight loop because it runs tens of millions of times per run. The
// trade-history replay (runCombo) cross-checks its numbers.
function runWideSim(
  cx: WideCtx,
  vote: Int8Array,
  exitCfg: ExitConfig,
  exitSig: Int8Array | null,
  atrSeries: Float64Array | null,
  feeLev: number,
  fundLev: number,
  lev: number,
): WideMetrics {
  const n = cx.n;
  const close = cx.close;
  const high = cx.high;
  const low = cx.low;
  const priceRet = cx.priceRet;
  const tpPct = exitCfg.tpPct;
  const slPct = exitCfg.slPct;
  const hasTpSl = tpPct !== null || slPct !== null;
  const mode = exitCfg.mode;
  const trailAct = exitCfg.trailActPct ?? null;
  const trailDist = exitCfg.trailDistPct ?? null;
  const maxHoldCandles =
    exitCfg.maxHoldDays != null
      ? Math.max(1, Math.round(exitCfg.maxHoldDays * cx.candlesPerDay))
      : null;
  const atrStopMult = exitCfg.atrStopMult ?? null;
  const hasIntraday = hasTpSl || trailAct !== null || atrStopMult !== null;
  let equity = 1;
  let pos = 0;
  let peak = 1;
  let maxDd = 0;
  let entryEquity = -1;
  let entryPrice = 0;
  let entryIdx = -1;
  let trailPeakPx = 0;
  let atrStopPx = 0;
  let wins = 0;
  let trades = 0;
  let retMean = 0;
  let retM2 = 0;
  let retCount = 0;
  const yearEndEq = new Float64Array(4);
  const yearSet = new Uint8Array(4);

  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const prevEq = equity;
      let closedIntraday = false;
      if (pos !== 0 && entryEquity >= 0 && hasIntraday) {
        const prevClose = close[i - 1] ?? 0;
        if (prevClose > 0) {
          const isLong = pos > 0;
          const hi = high[i] ?? 0;
          const lo = low[i] ?? 0;
          let exitPrice = 0;
          if (slPct !== null) {
            const slPx = isLong
              ? entryPrice * (1 - slPct / 100)
              : entryPrice * (1 + slPct / 100);
            if (isLong ? lo <= slPx : hi >= slPx) exitPrice = slPx;
          }
          if (exitPrice === 0 && atrStopPx > 0) {
            if (isLong ? lo <= atrStopPx : hi >= atrStopPx)
              exitPrice = atrStopPx;
          }
          if (exitPrice === 0 && tpPct !== null) {
            const tpPx = isLong
              ? entryPrice * (1 + tpPct / 100)
              : entryPrice * (1 - tpPct / 100);
            if (isLong ? hi >= tpPx : lo <= tpPx) exitPrice = tpPx;
          }
          if (exitPrice === 0 && trailAct !== null && trailDist !== null) {
            if (isLong) {
              if (hi > trailPeakPx) trailPeakPx = hi;
              if (
                entryPrice > 0 &&
                trailPeakPx >= entryPrice * (1 + trailAct / 100)
              ) {
                const stop = trailPeakPx * (1 - trailDist / 100);
                if (lo <= stop) exitPrice = stop;
              }
            } else {
              if (trailPeakPx === 0 || lo < trailPeakPx) trailPeakPx = lo;
              if (
                entryPrice > 0 &&
                trailPeakPx <= entryPrice * (1 - trailAct / 100)
              ) {
                const stop = trailPeakPx * (1 + trailDist / 100);
                if (hi >= stop) exitPrice = stop;
              }
            }
          }
          if (exitPrice !== 0) {
            let change = pos * lev * (exitPrice / prevClose - 1) - fundLev;
            if (change < -0.98) change = -0.98;
            equity *= 1 + change;
            equity *= 1 - feeLev;
            trades += 1;
            if (equity > entryEquity) wins += 1;
            entryEquity = -1;
            entryPrice = 0;
            entryIdx = -1;
            trailPeakPx = 0;
            atrStopPx = 0;
            pos = 0;
            closedIntraday = true;
          }
        }
      }
      if (!closedIntraday && pos !== 0) {
        let change = pos * lev * (priceRet[i] ?? 0) - fundLev;
        if (change < -0.98) change = -0.98;
        equity *= 1 + change;
      }
      const r = prevEq > 0 ? equity / prevEq - 1 : 0;
      retCount += 1;
      const delta = r - retMean;
      retMean += delta / retCount;
      retM2 += delta * (r - retMean);
    }
    if (equity > peak) peak = equity;
    if (peak > 0) {
      const dd = equity / peak - 1;
      if (dd < maxDd) maxDd = dd;
    }

    const voteTarget = vote[i] ?? 0;
    let target: number;
    if (mode === "flat") {
      target =
        pos !== 0 && voteTarget !== 0 && voteTarget !== pos ? 0 : voteTarget;
    } else if (mode === "indicator") {
      const es = exitSig ? (exitSig[i] ?? 0) : 0;
      if (pos !== 0 && ((pos > 0 && es < 0) || (pos < 0 && es > 0))) {
        target = 0;
      } else if (pos === 0) {
        target = voteTarget;
      } else {
        target = pos;
      }
    } else {
      target = voteTarget;
    }
    if (
      maxHoldCandles !== null &&
      pos !== 0 &&
      entryIdx >= 0 &&
      i - entryIdx >= maxHoldCandles
    ) {
      target = 0;
    }
    if (i < n - 1 && target !== pos) {
      const units = Math.abs(target - pos);
      equity *= 1 - feeLev * units;
      if (pos !== 0) {
        trades += 1;
        if (equity > entryEquity) wins += 1;
        entryEquity = -1;
        entryPrice = 0;
        entryIdx = -1;
        trailPeakPx = 0;
        atrStopPx = 0;
      }
      if (target !== 0) {
        entryEquity = equity;
        entryPrice = close[i] ?? 0;
        entryIdx = i;
        trailPeakPx = entryPrice;
        if (atrStopMult !== null && atrSeries) {
          const a = atrSeries[i] ?? 0;
          atrStopPx =
            a > 0
              ? target > 0
                ? entryPrice - atrStopMult * a
                : entryPrice + atrStopMult * a
              : 0;
        }
      }
      pos = target;
      if (equity > peak) peak = equity;
      if (peak > 0) {
        const dd = equity / peak - 1;
        if (dd < maxDd) maxDd = dd;
      }
    }
    if (cx.isYearEnd[i] === 1) {
      const yi = cx.yearIdx[i] ?? -1;
      if (yi >= 0) {
        yearEndEq[yi] = equity;
        yearSet[yi] = 1;
      }
    }
  }
  if (pos !== 0 && entryEquity >= 0) {
    trades += 1;
    if (equity > entryEquity) wins += 1;
  }
  const totalReturn = equity - 1;
  const apr = equity > 0 ? Math.pow(equity, 1 / cx.yearsSpan) - 1 : -1;
  let sharpe = 0;
  if (retCount > 2 && retM2 > 0) {
    const sd = Math.sqrt(retM2 / retCount);
    if (sd > 0) sharpe = (retMean / sd) * Math.sqrt(365 * cx.candlesPerDay);
  }
  const yearRet = (yi: number): number => {
    if (yearSet[yi] !== 1) return 0;
    const end = yearEndEq[yi] ?? 1;
    const base = yi > 0 && yearSet[yi - 1] === 1 ? (yearEndEq[yi - 1] ?? 1) : 1;
    if (base <= 0) return 0;
    return end / base - 1;
  };
  return {
    totalReturn,
    apr,
    ret2023: yearRet(0),
    ret2024: yearRet(1),
    ret2025: yearRet(2),
    ret2026: yearRet(3),
    maxDrawdown: maxDd,
    winRate: trades > 0 ? wins / trades : 0,
    trades,
    sharpe,
    finalEquity: equity,
  };
}

type WideCandidate = {
  comboKey: string;
  modules: string[];
  variants: Record<string, string>;
  exit: ExitConfig;
  category: number;
  family: string;
  metrics: WideMetrics;
};

// Category pruning: top `cap` by APR; when familyCap is on, no exit
// family may exceed 40% of the stored set (greedy pass with a
// per-family limit, then an iterative trim for concentrated sets).
function pruneWideCandidates(
  cands: WideCandidate[],
  cap: number,
  familyCap: boolean,
): WideCandidate[] {
  const sorted = [...cands].sort(
    (a, b) => b.metrics.apr - a.metrics.apr || (a.comboKey < b.comboKey ? -1 : 1),
  );
  if (!familyCap) return sorted.slice(0, cap);
  const limit = Math.max(1, Math.floor(cap * 0.4));
  const famCount = new Map<string, number>();
  const accepted: WideCandidate[] = [];
  for (const c of sorted) {
    if (accepted.length >= cap) break;
    const f = famCount.get(c.family) ?? 0;
    if (f >= limit) continue;
    famCount.set(c.family, f + 1);
    accepted.push(c);
  }
  // If one family still exceeds 40% of the (smaller) accepted set,
  // trim its lowest-APR members until the share holds.
  for (let guard = 0; guard < 64; guard++) {
    const total = accepted.length;
    if (total <= 5) break;
    const maxShare = Math.floor(total * 0.4);
    let worstFam = "";
    let worstCount = 0;
    const counts = new Map<string, number>();
    for (const c of accepted) counts.set(c.family, (counts.get(c.family) ?? 0) + 1);
    for (const [f, n] of counts) {
      if (n > worstCount) {
        worstCount = n;
        worstFam = f;
      }
    }
    if (worstCount <= maxShare) break;
    for (let i = accepted.length - 1; i >= 0; i--) {
      if (accepted[i]?.family === worstFam) {
        accepted.splice(i, 1);
        break;
      }
    }
  }
  return accepted;
}

// ---------------------------------------------------------------- shapes

const settingsShape = z.object({
  feePct: z.number(),
  fundingPctPerDay: z.number(),
  leverage: z.number(),
  timeframe: z.string().optional(),
  coin: z.string().optional(),
});

const metricsShape = z.object({
  totalReturn: z.number(),
  apr: z.number(),
  ret2023: z.number(),
  ret2024: z.number(),
  ret2025: z.number(),
  ret2026: z.number(),
  maxDrawdown: z.number(),
});

const exitShape = z.object({
  key: z.string(),
  mode: z.string(),
  indicator: z.string().nullable(),
  tpPct: z.number().nullable(),
  slPct: z.number().nullable(),
  label: z.string(),
  short: z.string(),
  // Wide-search extensions (absent on every pre-existing stored exit).
  family: z.string().nullable().optional(),
  ownVariant: z.boolean().optional(),
  trailActPct: z.number().nullable().optional(),
  trailDistPct: z.number().nullable().optional(),
  maxHoldDays: z.number().nullable().optional(),
  atrStopMult: z.number().nullable().optional(),
});

const searchShape = z.object({
  totalConfigs: z.number(),
  stageA: z.number(),
  stageB: z.number(),
  stageC: z.number(),
  variantSignals: z.number(),
  exitConfigs: z.number(),
  timeframe: z.string().optional(),
  candlesPerDay: z.number().optional(),
  coin: z.string().optional(),
});

const resultRowShape = metricsShape.extend({
  comboKey: z.string(),
  modules: z.array(z.string()),
  variants: z.record(z.string(), z.string()),
  exit: exitShape,
  moduleCount: z.number(),
  winRate: z.number(),
  trades: z.number(),
  sharpe: z.number(),
  finalEquity: z.number(),
});

const curveShape = z.array(z.object({ t: z.number(), v: z.number() }));

const crossRowShape = metricsShape.extend({
  coin: z.string(),
  source: z.string(),
  candleCount: z.number(),
  firstDate: z.string(),
  lastDate: z.string(),
  winRate: z.number(),
  trades: z.number(),
  sharpe: z.number(),
  finalEquity: z.number(),
  benchmarkTotal: z.number(),
  yearsPositive: z.number(),
  yearsWithData: z.number(),
  yearsList: z.array(z.number()),
  passed: z.boolean(),
  error: z.string().nullable(),
});

const crossValidationShape = z.object({
  runAt: z.string(),
  sourceCoin: z.string(),
  timeframe: z.string(),
  modules: z.array(z.string()),
  variants: z.record(z.string(), z.string()),
  exit: exitShape,
  settings: settingsShape,
  rows: z.array(crossRowShape),
});

const familyRowShape = metricsShape.extend({
  configKey: z.string(),
  label: z.string(),
  short: z.string(),
  params: z.record(z.string(), z.union([z.number(), z.string()])),
  stats: z.record(z.string(), z.number()),
  winRate: z.number(),
  trades: z.number(),
  sharpe: z.number(),
  finalEquity: z.number(),
  benchmarkTotal: z.number(),
});

const familyRunShape = z.object({
  source: z.string(),
  fundingSource: z.string(),
  candleCount: z.number(),
  firstDate: z.string(),
  lastDate: z.string(),
  benchmarkTotal: z.number(),
  winnerCurve: curveShape,
  benchmarkCurve: curveShape,
  results: z.array(familyRowShape),
});

const familiesShape = z.object({
  runAt: z.string(),
  coin: z.string(),
  timeframe: z.string(),
  settings: settingsShape,
  grid: familyRunShape.nullable(),
  basis: familyRunShape.nullable(),
  basisError: z.string().nullable(),
});

const portfolioLegShape = metricsShape.extend({
  leg: z.string(),
  configKey: z.string(),
  label: z.string(),
  short: z.string(),
  params: z.record(z.string(), z.union([z.number(), z.string()])),
  modules: z.array(z.string()),
  variants: z.record(z.string(), z.string()),
  exit: exitShape.nullable(),
  winRate: z.number(),
  trades: z.number(),
  sharpe: z.number(),
  finalEquity: z.number(),
  curve: curveShape,
});

const portfolioRowShape = metricsShape.extend({
  presetKey: z.string(),
  presetLabel: z.string(),
  weights: z.record(z.string(), z.number()),
  winRate: z.number(),
  trades: z.number(),
  sharpe: z.number(),
  finalEquity: z.number(),
  benchmarkTotal: z.number(),
  yearsPositive: z.number(),
  yearsWithData: z.number(),
  curve: curveShape,
  benchmarkCurve: curveShape,
});

const portfolioShape = z.object({
  runAt: z.string(),
  coin: z.string(),
  timeframe: z.string(),
  settings: settingsShape,
  source: z.string(),
  fundingSource: z.string(),
  candleCount: z.number(),
  firstDate: z.string(),
  lastDate: z.string(),
  benchmarkTotal: z.number(),
  trendSourceCoin: z.string(),
  trendSourceTimeframe: z.string(),
  basisError: z.string().nullable(),
  legs: z.array(portfolioLegShape),
  rows: z.array(portfolioRowShape),
});

const selectiveStatsShape = z.object({
  totalDays: z.number(),
  tradingDays: z.number(),
  flatDays: z.number(),
  gateBlockedDays: z.number(),
  totalEntries: z.number(),
  avgEntriesPerDay: z.number(),
  maxEntriesInDay: z.number(),
  capHitDays: z.number(),
});

const selectiveRowShape = metricsShape.extend({
  comboKey: z.string(),
  modules: z.array(z.string()),
  variants: z.record(z.string(), z.string()),
  exit: exitShape,
  stats: selectiveStatsShape,
  winRate: z.number(),
  trades: z.number(),
  sharpe: z.number(),
  finalEquity: z.number(),
  benchmarkTotal: z.number(),
});

const selectiveShape = z.object({
  runAt: z.string(),
  coin: z.string(),
  maxPerDay: z.number(),
  configsTested: z.number(),
  source: z.string(),
  dailySource: z.string(),
  candleCount: z.number(),
  firstDate: z.string(),
  lastDate: z.string(),
  settings: settingsShape,
  benchmarkTotal: z.number(),
  winnerCurve: curveShape,
  benchmarkCurve: curveShape,
  // The winning configuration replayed WITHOUT the daily gate and
  // the entry cap (same entries/exit/costs on the same 1h candles).
  plainApr: z.number(),
  plainTotalReturn: z.number(),
  plainTrades: z.number(),
  plainMaxDrawdown: z.number(),
  results: z.array(selectiveRowShape),
});

// ------------------------------------------------------------ dry run
// Forward paper simulation (see the dry-run section below the snapshot
// loaders). Shapes first — the snapshot carries the runs.
const dryEvalShape = z.object({
  t: z.number(), // when the evaluation ran (epoch ms)
  candleT: z.number(), // the closed candle it evaluated (epoch ms)
  price: z.number(),
  signal: z.number(), // −1 / 0 / +1 vote at that candle (0 for grid/basis)
  action: z.string(),
  reason: z.string(),
  balance: z.number(),
});

const dryTradeShape = z.object({
  entryTime: z.number(),
  exitTime: z.number(),
  side: z.string(),
  entryPrice: z.number(),
  exitPrice: z.number(),
  pnlPct: z.number(),
  pnlUsd: z.number(),
  exitReason: z.string(),
  open: z.boolean(),
});

const dryRunShape = z.object({
  id: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
  status: z.string(),
  sourceKind: z.string(),
  sourceKey: z.string(),
  sourceLabel: z.string(),
  coin: z.string(),
  timeframe: z.string(),
  modules: z.array(z.string()),
  variants: z.record(z.string(), z.string()),
  exit: exitShape.nullable(),
  configLabel: z.string(),
  maxPerDay: z.number().nullable(),
  initialCapital: z.number(),
  positionSizePct: z.number(),
  compounding: z.boolean(),
  balance: z.number(),
  totalReturn: z.number(),
  lastPrice: z.number(),
  nextEvalAt: z.number(),
  evalCount: z.number(),
  tradeCount: z.number(),
  position: z
    .object({
      side: z.string(),
      entryPrice: z.number(),
      entryTime: z.number(),
      unrealizedPct: z.number(),
    })
    .nullable(),
  trades: z.array(dryTradeShape),
  evaluations: z.array(dryEvalShape),
  equityCurve: curveShape,
  backtestApr: z.number(),
  backtestTotal: z.number(),
  backtestTrades: z.number(),
});

type DryRunOut = z.infer<typeof dryRunShape>;
type DryEval = z.infer<typeof dryEvalShape>;
type DryTrade = z.infer<typeof dryTradeShape>;

type DryPosition = {
  side: number; // +1 long, −1 short (directional only)
  entryPrice: number;
  entryTime: number;
  entryBalance: number;
  // Wide-exit overlay state (absent on positions of older exits).
  peakPrice?: number; // most favorable price since entry (trailing stop)
  atrAtEntry?: number; // ATR value at the entry candle (ATR stop)
} | null;

// ------------------------------------------------- dry-run position storage
// Canonical stored form: position_json.side is ALWAYS a string —
// "long" / "short" for directional runs, "grid" / "basis" for family
// runs. Early directional runs stored the engine's raw numeric
// direction (+1 / −1) instead, which broke response validation for the
// whole snapshot. These helpers are the single boundary between the
// stored JSON and the engine's numeric DryPosition: every read
// tolerates the legacy numeric form, every write emits the string form.
type StoredDryPosition = {
  side: number | string;
  entryPrice: number;
  entryTime: number;
  entryBalance?: number;
  peakPrice?: number;
  atrAtEntry?: number;
};

function drySideString(side: number | string): string {
  if (typeof side === "number") return side > 0 ? "long" : "short";
  return side;
}

function drySideDirection(side: number | string): number {
  if (typeof side === "number") return side > 0 ? 1 : side < 0 ? -1 : 0;
  return side === "long" ? 1 : side === "short" ? -1 : 0;
}

function parseStoredPosition(raw: string): StoredDryPosition | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as StoredDryPosition;
    if (p && (typeof p.side === "number" || typeof p.side === "string")) {
      return p;
    }
    return null;
  } catch {
    return null;
  }
}

function serializeDryPosition(pos: NonNullable<DryPosition>): string {
  return JSON.stringify({
    side: pos.side > 0 ? "long" : "short",
    entryPrice: pos.entryPrice,
    entryTime: pos.entryTime,
    entryBalance: pos.entryBalance,
    peakPrice: pos.peakPrice,
    atrAtEntry: pos.atrAtEntry,
  });
}

function parseDryPosition(raw: string): DryPosition {
  const p = parseStoredPosition(raw);
  if (!p) return null;
  const dir = drySideDirection(p.side);
  if (dir === 0) return null;
  return {
    side: dir,
    entryPrice: p.entryPrice,
    entryTime: p.entryTime,
    entryBalance: p.entryBalance ?? 0,
    peakPrice: p.peakPrice,
    atrAtEntry: p.atrAtEntry,
  };
}

type DryConfig = {
  modules: string[];
  variants: Record<string, string>;
  exit: ExitJson | null;
  label: string;
  maxPerDay: number | null;
  gridKey?: string;
  basisKey?: string;
};

const snapshotShape = z.object({
  run: z
    .object({
      id: z.number(),
      runAt: z.string(),
      source: z.string(),
      candleCount: z.number(),
      firstDate: z.string(),
      lastDate: z.string(),
      combosTested: z.number(),
      settings: settingsShape,
      search: searchShape.nullable(),
      benchmark: metricsShape,
      winnerCurve: curveShape,
      benchmarkCurve: curveShape,
    })
    .nullable(),
  results: z.array(resultRowShape),
  crossValidation: crossValidationShape.nullable(),
  families: familiesShape.nullable(),
  portfolio: portfolioShape.nullable(),
  selective: selectiveShape.nullable(),
  dryRuns: z.array(dryRunShape),
  // Hasil-tersimpan metadata: how many stored results exist, and —
  // on a run* response — whether the result just shown came from
  // the store (fromCache) with its original compute time and the
  // data it covers. Plain reads report served: null.
  cache: z.object({
    stats: z.object({
      total: z.number(),
      byMode: z.record(z.string(), z.number()),
    }),
    served: z
      .object({
        mode: z.string(),
        fromCache: z.boolean(),
        computedAt: z.string(),
        candleCount: z.number(),
        lastDate: z.string(),
      })
      .nullable(),
  }),
});

type Snapshot = z.infer<typeof snapshotShape>;

// ------------------------------------------------------ wide shapes

const wideRunShape = z.object({
  id: z.number(),
  status: z.string(),
  stage: z.string(),
  stageMode: z.string(),
  coin: z.string(),
  timeframe: z.string(),
  settings: settingsShape,
  source: z.string(),
  candleCount: z.number(),
  firstDate: z.string(),
  lastDate: z.string(),
  combosPlanned: z.number(),
  combosExecuted: z.number(),
  combosStageA: z.number(),
  combosStageB: z.number(),
  countsPlanned: z.record(z.string(), z.number()),
  countsExecuted: z.record(z.string(), z.number()),
  calibration: z
    .object({
      measuredPairs: z.number(),
      pairsPerSec: z.number(),
      projectedHours: z.number(),
      stageMode: z.string(),
    })
    .nullable(),
  benchmark: metricsShape.nullable(),
  winnerCurve: curveShape,
  benchmarkCurve: curveShape,
  createdAt: z.string(),
  updatedAt: z.string(),
  error: z.string().nullable(),
  // True only when startWideSearch served an already-finished run
  // for the same settings + data fingerprint instead of starting
  // over (hasil tersimpan registry for the wide mode).
  servedFromCache: z.boolean(),
});

const wideSnapshotShape = z.object({
  run: wideRunShape.nullable(),
  storedCounts: z.record(z.string(), z.number()),
  winners: z.array(resultRowShape),
  top: z.array(resultRowShape),
});

const wideCategoryShape = z.object({
  runId: z.number().nullable(),
  status: z.string(),
  stage: z.string(),
  category: z.number(),
  module: z.string().nullable(),
  tested: z.number(),
  storedTotal: z.number(),
  rows: z.array(resultRowShape),
});

type WideRunOut = z.infer<typeof wideRunShape>;
type WideSnapshot = z.infer<typeof wideSnapshotShape>;
type WideCategoryOut = z.infer<typeof wideCategoryShape>;
type WideResultRow = typeof schema.wideResults.$inferSelect;
type WideRunRow = typeof schema.wideRuns.$inferSelect;

function wideResultRowOut(r: WideResultRow): z.infer<typeof resultRowShape> {
  return {
    comboKey: r.comboKey,
    modules: JSON.parse(r.modulesJson) as string[],
    variants: JSON.parse(r.variantsJson) as Record<string, string>,
    exit: parseExitJson(r.exitJson),
    moduleCount: r.moduleCount,
    totalReturn: r.totalReturn,
    apr: r.apr,
    ret2023: r.ret2023,
    ret2024: r.ret2024,
    ret2025: r.ret2025,
    ret2026: r.ret2026,
    maxDrawdown: r.maxDrawdown,
    winRate: r.winRate,
    trades: r.trades,
    sharpe: r.sharpe,
    finalEquity: r.finalEquity,
  };
}

function wideRunOut(row: WideRunRow): WideRunOut {
  let counts: { planned?: Record<string, number>; executed?: Record<string, number> } = {};
  try {
    counts = JSON.parse(row.countsJson) as typeof counts;
  } catch {
    counts = {};
  }
  let calibration: WideRunOut["calibration"] = null;
  if (row.calibrationJson) {
    try {
      calibration = JSON.parse(row.calibrationJson) as WideRunOut["calibration"];
    } catch {
      calibration = null;
    }
  }
  let benchmark: WideRunOut["benchmark"] = null;
  if (row.benchmarkJson) {
    try {
      benchmark = JSON.parse(row.benchmarkJson) as WideRunOut["benchmark"];
    } catch {
      benchmark = null;
    }
  }
  return {
    id: row.id,
    status: row.status,
    stage: row.stage,
    stageMode: row.stageMode,
    coin: row.coin,
    timeframe: row.timeframe,
    settings: JSON.parse(row.settingsJson) as z.infer<typeof settingsShape>,
    source: row.source,
    candleCount: row.candleCount,
    firstDate: row.firstDate,
    lastDate: row.lastDate,
    combosPlanned: row.combosPlanned,
    combosExecuted: row.combosExecuted,
    combosStageA: row.combosStageA,
    combosStageB: row.combosStageB,
    countsPlanned: counts.planned ?? {},
    countsExecuted: counts.executed ?? {},
    calibration,
    benchmark,
    winnerCurve: row.winnerCurveJson
      ? (JSON.parse(row.winnerCurveJson) as { t: number; v: number }[])
      : [],
    benchmarkCurve: row.benchmarkCurveJson
      ? (JSON.parse(row.benchmarkCurveJson) as { t: number; v: number }[])
      : [],
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    error: row.error ?? null,
    servedFromCache: false,
  };
}

async function loadWideRunRow(
  ctx: Ctx,
  coin?: string,
  timeframe?: string,
  onlyDone?: boolean,
): Promise<WideRunRow | null> {
  const db = ctx.db<typeof schema>();
  const all = await db
    .select()
    .from(schema.wideRuns)
    .orderBy(desc(schema.wideRuns.id));
  const rows = onlyDone ? all.filter((r) => r.status === "done") : all;
  if (coin && timeframe) {
    return rows.find((r) => r.coin === coin && r.timeframe === timeframe) ?? null;
  }
  return rows[0] ?? null;
}

async function loadWideSnapshot(
  ctx: Ctx,
  coin?: string,
  timeframe?: string,
  onlyDone?: boolean,
): Promise<WideSnapshot> {
  const db = ctx.db<typeof schema>();
  const run = await loadWideRunRow(ctx, coin, timeframe, onlyDone);
  if (!run) return { run: null, storedCounts: {}, winners: [], top: [] };
  const rows = await db
    .select()
    .from(schema.wideResults)
    .where(eq(schema.wideResults.runId, run.id))
    .orderBy(desc(schema.wideResults.apr));
  const finalRows = rows.filter((r) => r.stage === "final");
  const storedCounts: Record<string, number> = {};
  const winners: z.infer<typeof resultRowShape>[] = [];
  const seenCat = new Set<number>();
  for (const r of finalRows) {
    const cat = String(r.category);
    storedCounts[cat] = (storedCounts[cat] ?? 0) + 1;
    if (!seenCat.has(r.category)) {
      seenCat.add(r.category);
      winners.push(wideResultRowOut(r));
    }
  }
  winners.sort((a, b) => a.moduleCount - b.moduleCount);
  return {
    run: wideRunOut(run),
    storedCounts,
    winners,
    top: finalRows.slice(0, 10).map(wideResultRowOut),
  };
}

type ExitJson = z.infer<typeof exitShape>;
type SearchJson = z.infer<typeof searchShape>;

function exitToJson(e: ExitConfig): ExitJson {
  return {
    key: e.key,
    mode: e.mode,
    indicator: e.indicator,
    tpPct: e.tpPct,
    slPct: e.slPct,
    label: e.label,
    short: e.short,
    family: e.family ?? null,
    ownVariant: e.ownVariant ?? false,
    trailActPct: e.trailActPct ?? null,
    trailDistPct: e.trailDistPct ?? null,
    maxHoldDays: e.maxHoldDays ?? null,
    atrStopMult: e.atrStopMult ?? null,
  };
}

function parseExitJson(raw: string): ExitJson {
  try {
    const parsed = JSON.parse(raw) as Partial<ExitJson>;
    if (parsed && typeof parsed.key === "string" && parsed.key) {
      return {
        key: parsed.key,
        mode: parsed.mode ?? "flip",
        indicator: parsed.indicator ?? null,
        tpPct: parsed.tpPct ?? null,
        slPct: parsed.slPct ?? null,
        label: parsed.label ?? FLIP_EXIT.label,
        short: parsed.short ?? FLIP_EXIT.short,
        family: parsed.family ?? null,
        ownVariant: parsed.ownVariant ?? false,
        trailActPct: parsed.trailActPct ?? null,
        trailDistPct: parsed.trailDistPct ?? null,
        maxHoldDays: parsed.maxHoldDays ?? null,
        atrStopMult: parsed.atrStopMult ?? null,
      };
    }
  } catch {
    // fall through to the baseline exit
  }
  return exitToJson(FLIP_EXIT);
}

function parseSearchJson(raw: string): SearchJson | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SearchJson>;
    if (parsed && typeof parsed.totalConfigs === "number") {
      return {
        totalConfigs: parsed.totalConfigs,
        stageA: parsed.stageA ?? 0,
        stageB: parsed.stageB ?? 0,
        stageC: parsed.stageC ?? 0,
        variantSignals: parsed.variantSignals ?? 0,
        exitConfigs: parsed.exitConfigs ?? 0,
        timeframe: parsed.timeframe,
        candlesPerDay: parsed.candlesPerDay,
        coin: parsed.coin,
      };
    }
  } catch {
    // old runs have no search metadata
  }
  return null;
}

type CrossValidation = z.infer<typeof crossValidationShape>;

async function loadCrossValidation(
  ctx: Ctx,
): Promise<CrossValidation | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.crossValidationResults)
    .orderBy(asc(schema.crossValidationResults.id));
  const head = rows[0];
  if (!head) return null;
  return {
    runAt: head.runAt.toISOString(),
    sourceCoin: head.sourceCoin,
    timeframe: head.timeframe,
    modules: JSON.parse(head.modulesJson) as string[],
    variants: JSON.parse(head.variantsJson) as Record<string, string>,
    exit: parseExitJson(head.exitJson),
    settings: JSON.parse(head.settingsJson) as z.infer<typeof settingsShape>,
    rows: rows.map((r) => ({
      coin: r.coin,
      source: r.source,
      candleCount: r.candleCount,
      firstDate: r.firstDate,
      lastDate: r.lastDate,
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity,
      benchmarkTotal: r.benchmarkTotal,
      yearsPositive: r.yearsPositive,
      yearsWithData: r.yearsWithData,
      yearsList: JSON.parse(r.yearsListJson) as number[],
      passed: r.passed === 1,
      error: r.error ?? null,
    })),
  };
}

type Families = z.infer<typeof familiesShape>;
type FamilyRun = z.infer<typeof familyRunShape>;

async function loadFamilies(ctx: Ctx): Promise<Families | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.familyResults)
    .orderBy(asc(schema.familyResults.id));
  const head = rows[0];
  if (!head) return null;
  const buildRun = (family: string): FamilyRun | null => {
    const fam = rows.filter((r) => r.family === family);
    const first = fam[0];
    if (!first) return null;
    const winnerRow = fam.find((r) => r.winnerCurveJson !== "");
    return {
      source: first.source,
      fundingSource: first.fundingSource,
      candleCount: first.candleCount,
      firstDate: first.firstDate,
      lastDate: first.lastDate,
      benchmarkTotal: first.benchmarkTotal,
      winnerCurve: winnerRow
        ? (JSON.parse(winnerRow.winnerCurveJson) as { t: number; v: number }[])
        : [],
      benchmarkCurve: winnerRow
        ? (JSON.parse(winnerRow.benchmarkCurveJson) as {
            t: number;
            v: number;
          }[])
        : [],
      results: fam.map((r) => ({
        configKey: r.configKey,
        label: r.label,
        short: r.short,
        params: JSON.parse(r.paramsJson) as Record<string, number | string>,
        stats: JSON.parse(r.statsJson) as Record<string, number>,
        totalReturn: r.totalReturn,
        apr: r.apr,
        ret2023: r.ret2023,
        ret2024: r.ret2024,
        ret2025: r.ret2025,
        ret2026: r.ret2026,
        maxDrawdown: r.maxDrawdown,
        winRate: r.winRate,
        trades: r.trades,
        sharpe: r.sharpe,
        finalEquity: r.finalEquity,
        benchmarkTotal: r.benchmarkTotal,
      })),
    };
  };
  // A basis run that could not be evaluated (funding archive missing
  // or too short for this asset) is stored as one sentinel row whose
  // label carries the reason; surface it as basisError, not results.
  const basisRows = rows.filter((r) => r.family === "basis");
  const basisSentinel =
    basisRows.length === 1 && basisRows[0]?.configKey === "__error__"
      ? basisRows[0]
      : undefined;
  return {
    runAt: head.runAt.toISOString(),
    coin: head.coin,
    timeframe: head.timeframe,
    settings: JSON.parse(head.settingsJson) as z.infer<typeof settingsShape>,
    grid: buildRun("grid"),
    basis: basisSentinel ? null : buildRun("basis"),
    basisError: basisSentinel ? basisSentinel.label : null,
  };
}

type Portfolio = z.infer<typeof portfolioShape>;

async function loadPortfolio(ctx: Ctx): Promise<Portfolio | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.portfolioResults)
    .orderBy(asc(schema.portfolioResults.id));
  const head = rows[0];
  if (!head) return null;
  // The legs (with their equity curves) are stored only on the first
  // preset's row; the other rows carry an empty legs_json.
  const legsRow = rows.find((r) => r.legsJson !== "[]") ?? head;
  return {
    runAt: head.runAt.toISOString(),
    coin: head.coin,
    timeframe: head.timeframe,
    settings: JSON.parse(head.settingsJson) as z.infer<typeof settingsShape>,
    source: head.source,
    fundingSource: head.fundingSource,
    candleCount: head.candleCount,
    firstDate: head.firstDate,
    lastDate: head.lastDate,
    benchmarkTotal: head.benchmarkTotal,
    trendSourceCoin: head.trendSourceCoin,
    trendSourceTimeframe: head.trendSourceTimeframe,
    basisError: head.basisError ?? null,
    legs: JSON.parse(legsRow.legsJson) as z.infer<
      typeof portfolioLegShape
    >[],
    rows: rows.map((r) => ({
      presetKey: r.presetKey,
      presetLabel: r.presetLabel,
      weights: JSON.parse(r.weightsJson) as Record<string, number>,
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity,
      benchmarkTotal: r.benchmarkTotal,
      yearsPositive: r.yearsPositive,
      yearsWithData: r.yearsWithData,
      curve: r.curveJson
        ? (JSON.parse(r.curveJson) as { t: number; v: number }[])
        : [],
      benchmarkCurve: r.benchmarkCurveJson
        ? (JSON.parse(r.benchmarkCurveJson) as { t: number; v: number }[])
        : [],
    })),
  };
}

type Selective = z.infer<typeof selectiveShape>;

async function loadSelective(ctx: Ctx): Promise<Selective | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.selectiveResults)
    .orderBy(desc(schema.selectiveResults.apr));
  const head = rows[0];
  if (!head) return null;
  const winnerRow = rows.find((r) => r.winnerCurveJson !== "");
  const winnerStats = winnerRow
    ? (JSON.parse(winnerRow.statsJson) as Record<string, number>)
    : {};
  const toStats = (raw: string): z.infer<typeof selectiveStatsShape> => {
    const s = JSON.parse(raw) as Partial<SelectiveStats>;
    return {
      totalDays: s.totalDays ?? 0,
      tradingDays: s.tradingDays ?? 0,
      flatDays: s.flatDays ?? 0,
      gateBlockedDays: s.gateBlockedDays ?? 0,
      totalEntries: s.totalEntries ?? 0,
      avgEntriesPerDay: s.avgEntriesPerDay ?? 0,
      maxEntriesInDay: s.maxEntriesInDay ?? 0,
      capHitDays: s.capHitDays ?? 0,
    };
  };
  return {
    runAt: head.runAt.toISOString(),
    coin: head.coin,
    maxPerDay: head.maxPerDay,
    configsTested: head.configsTested,
    source: head.source,
    dailySource: head.dailySource,
    candleCount: head.candleCount,
    firstDate: head.firstDate,
    lastDate: head.lastDate,
    settings: JSON.parse(head.settingsJson) as z.infer<typeof settingsShape>,
    benchmarkTotal: head.benchmarkTotal,
    winnerCurve: winnerRow
      ? (JSON.parse(winnerRow.winnerCurveJson) as { t: number; v: number }[])
      : [],
    benchmarkCurve: winnerRow
      ? (JSON.parse(winnerRow.benchmarkCurveJson) as {
          t: number;
          v: number;
        }[])
      : [],
    plainApr: winnerStats.plainApr ?? 0,
    plainTotalReturn: winnerStats.plainTotalReturn ?? 0,
    plainTrades: winnerStats.plainTrades ?? 0,
    plainMaxDrawdown: winnerStats.plainMaxDrawdown ?? 0,
    results: rows.map((r) => ({
      comboKey: r.comboKey,
      modules: JSON.parse(r.modulesJson) as string[],
      variants: JSON.parse(r.variantsJson) as Record<string, string>,
      exit: parseExitJson(r.exitJson),
      stats: toStats(r.statsJson),
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity,
      benchmarkTotal: r.benchmarkTotal,
    })),
  };
}

function parseDryConfig(raw: string): DryConfig {
  try {
    const p = JSON.parse(raw) as Partial<DryConfig>;
    return {
      modules: p.modules ?? [],
      variants: p.variants ?? {},
      exit: p.exit ?? null,
      label: p.label ?? "",
      maxPerDay: p.maxPerDay ?? null,
      gridKey: p.gridKey,
      basisKey: p.basisKey,
    };
  } catch {
    return { modules: [], variants: {}, exit: null, label: "", maxPerDay: null };
  }
}

async function loadDryRuns(ctx: Ctx): Promise<DryRunOut[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.dryrunRuns)
    .orderBy(desc(schema.dryrunRuns.id));
  return rows.map((r) => {
    const cfg = parseDryConfig(r.configJson);
    const storedPos = parseStoredPosition(r.positionJson);
    // Normalize to the canonical string side ("long"/"short"/"grid"/
    // "basis") — legacy rows may still carry a numeric direction.
    const pos = storedPos
      ? {
          side: drySideString(storedPos.side),
          entryPrice: storedPos.entryPrice,
          entryTime: storedPos.entryTime,
        }
      : null;
    const unrealizedPct =
      pos && pos.entryPrice > 0 && r.lastPrice > 0
        ? pos.side === "long"
          ? r.lastPrice / pos.entryPrice - 1
          : pos.side === "short"
            ? pos.entryPrice / r.lastPrice - 1
            : 0
        : 0;
    return {
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      status: r.status,
      sourceKind: r.sourceKind,
      sourceKey: r.sourceKey,
      sourceLabel: r.sourceLabel,
      coin: r.coin,
      timeframe: r.timeframe,
      modules: cfg.modules,
      variants: cfg.variants,
      exit: cfg.exit,
      configLabel: cfg.label,
      maxPerDay: cfg.maxPerDay,
      initialCapital: r.initialCapital,
      positionSizePct: r.positionSizePct,
      compounding: r.compounding === 1,
      balance: r.balance,
      totalReturn: r.initialCapital > 0 ? r.balance / r.initialCapital - 1 : 0,
      lastPrice: r.lastPrice,
      nextEvalAt: r.nextEvalAt,
      evalCount: r.evalCount,
      tradeCount: (JSON.parse(r.tradesJson) as DryTrade[]).length,
      position: pos
        ? {
            side: pos.side,
            entryPrice: pos.entryPrice,
            entryTime: pos.entryTime,
            unrealizedPct,
          }
        : null,
      trades: JSON.parse(r.tradesJson) as DryTrade[],
      evaluations: JSON.parse(r.evaluationsJson) as DryEval[],
      equityCurve: JSON.parse(r.equityCurveJson) as { t: number; v: number }[],
      backtestApr: r.backtestApr,
      backtestTotal: r.backtestTotal,
      backtestTrades: r.backtestTrades,
    };
  });
}

// ------------------------------------------------------- dry-run engine
// Forward paper simulation. Research principles (binding): ONE engine —
// directional runs step candle by candle through the same vote, exit,
// TP/SL, fee and funding semantics as runCombo / runComboSelective;
// grid & basis runs replay their forward window through runGrid /
// runBasis themselves. Signals come only from CLOSED candles and take
// effect on the NEXT candle (no look-ahead). Fees are always charged.
// There are no exchange credentials and no order calls anywhere here.

type DryRow = typeof schema.dryrunRuns.$inferSelect;

async function saveDryRow(
  ctx: Ctx,
  id: number,
  patch: Partial<DryRow>,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db
    .update(schema.dryrunRuns)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(schema.dryrunRuns.id, id));
}

// Evaluates one dry run against fresh candles: processes every closed
// candle newer than the run's last evaluated candle, appending one
// audit-log entry per candle. When `initial` is true the run has just
// been created (or reset): the last closed candle is logged as the
// first evaluation and no position is opened yet — the first possible
// entry is on the next candle, exactly like the backtest timing.
async function evaluateDryRun(
  ctx: Ctx,
  row: DryRow,
  fetchCsv: FetchCsv,
  initial: boolean,
): Promise<void> {
  const cfg = parseDryConfig(row.configJson);
  const settings = JSON.parse(row.settingsJson) as Settings;
  const coin = coinOf(row.coin);
  const tf = row.timeframe as Timeframe;
  const intervalMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
  const now = Date.now();
  const { candles: allCandles } = await fetchCandles(tf, fetchCsv, coin);
  // Only candles whose close time has passed may be evaluated.
  const candles = allCandles.filter((c) => c.t + intervalMs <= now);
  if (candles.length < 30) {
    throw new Error("Data candle segar tidak cukup untuk evaluasi dry run.");
  }
  const f = row.positionSizePct / 100;
  const compounding = row.compounding === 1;
  const feeLev = (settings.feePct / 100) * settings.leverage;
  const fundLev =
    (settings.fundingPctPerDay / 100 / TIMEFRAME_META[tf].candlesPerDay) *
    settings.leverage;
  let balance = row.balance;
  let evalCount = row.evalCount;
  const trades = JSON.parse(row.tradesJson) as DryTrade[];
  const evaluations = JSON.parse(row.evaluationsJson) as DryEval[];
  const curve = JSON.parse(row.equityCurveJson) as { t: number; v: number }[];
  const state = JSON.parse(row.stateJson || "{}") as {
    entriesByDay?: Record<string, number>;
    startCandleT?: number;
  };
  const entriesByDay = state.entriesByDay ?? {};

  const applyReturn = (net: number): void => {
    const clamped = Math.max(net, -0.98);
    if (compounding) balance *= 1 + f * clamped;
    else balance += f * row.initialCapital * clamped;
    if (balance < 0) balance = 0;
  };
  const applyFee = (units: number): void => {
    if (compounding) balance *= 1 - f * feeLev * units;
    else balance -= f * row.initialCapital * feeLev * units;
    if (balance < 0) balance = 0;
  };

  let lastCandleT = row.lastCandleT;
  let lastPrice = row.lastPrice;
  let positionJson = row.positionJson;

  if (row.sourceKind === "grid" || row.sourceKind === "basis") {
    // Family runs: replay the forward window (creation candle → last
    // closed candle) through the family's own engine each evaluation.
    const startT = state.startCandleT ?? candles[candles.length - 1]?.t ?? 0;
    const slice = candles.filter((c) => c.t >= startT);
    const last = candles[candles.length - 1];
    if (!initial && last && last.t <= row.lastCandleT) {
      // No new closed candle since the last evaluation — nothing to
      // log; the next scheduled refresh will pick up the next candle.
      return;
    }
    if (slice.length >= 1 && last) {
      const cx = buildCandleCtx(slice);
      let factor = 1;
      let famTrades: TradeRecord[] = [];
      let openLots = 0;
      let inBasis = false;
      if (slice.length < 2) {
        // Only the creation candle exists so far: the first
        // evaluation is logged with factor 1 and no position.
      } else if (row.sourceKind === "grid") {
        const gcfg = GRID_CATALOG.find((c) => c.key === cfg.gridKey);
        if (gcfg) {
          const m = runGrid(cx, slice, gcfg, settings, false, true);
          factor = m.finalEquity;
          famTrades = m.tradeList;
          openLots = Math.round(m.stats.openLots ?? 0);
        }
      } else {
        const bcfg = BASIS_CATALOG.find((c) => c.key === cfg.basisKey);
        if (bcfg) {
          const funding = await fetchFundingRates(fetchCsv, coin);
          const m = runBasis(cx, slice, funding, bcfg, settings, false, true);
          factor = m.finalEquity;
          famTrades = m.tradeList;
          inBasis = famTrades.some((t) => t.open);
        }
      }
      const alloc = row.initialCapital * f;
      const idle = row.initialCapital - alloc;
      balance = idle + alloc * factor;
      // Rebuild the closed-trade log from the engine's own trade list.
      trades.length = 0;
      let prevCum = 0;
      for (const t of famTrades) {
        if (t.open) continue;
        const growth = prevCum > -1 ? (1 + t.cumPct) / (1 + prevCum) : 1;
        prevCum = t.cumPct;
        trades.push({
          entryTime: t.entryTime,
          exitTime: t.exitTime,
          side: t.side,
          entryPrice: t.entryPrice,
          exitPrice: t.exitPrice,
          pnlPct: growth - 1,
          pnlUsd: alloc * (growth - 1),
          exitReason: t.exitReason,
          open: false,
        });
      }
      curve.length = 0;
      curve.push({ t: startT, v: row.initialCapital });
      if (last.t !== startT) curve.push({ t: last.t, v: balance });
      positionJson =
        row.sourceKind === "grid"
          ? openLots > 0
            ? JSON.stringify({ side: "grid", entryPrice: last.c, entryTime: startT })
            : ""
          : inBasis
            ? JSON.stringify({ side: "basis", entryPrice: last.c, entryTime: startT })
            : "";
      evaluations.push({
        t: now,
        candleT: last.t,
        price: last.c,
        signal: 0,
        action: initial
          ? "Evaluasi awal dry run"
          : "Evaluasi terjadwal",
        reason: initial
          ? `Run dibuat dari candle tutup terakhir (${new Date(last.t).toISOString().slice(0, 16).replace("T", " ")} UTC). Mesin ${row.sourceKind} mulai memantau dari candle berikutnya — belum ada posisi.`
          : `Jendela forward sejak run dibuat dimainkan ulang dengan mesin ${row.sourceKind} yang sama seperti backtest: faktor ekuitas ${factor.toFixed(4)}, ${trades.length} trade/lot selesai${row.sourceKind === "grid" ? `, ${openLots} lot masih terbuka` : ""}.`,
        balance,
      });
      evalCount += 1;
      lastCandleT = last.t;
      lastPrice = last.c;
    }
  } else {
    // Directional (search / selective / wide): step through new
    // closed candles. Signals resolve through the parameter-spec
    // resolver, so wide-search variants (and own-variant / ATR exits)
    // evaluate exactly like legacy ones.
    const variantSignals = buildVariantSignals(candles);
    const resolver = makeSignalResolver(candles, variantSignals);
    const sigOf = (mod: string, variant: string): Int8Array =>
      resolver.sigOf(mod as ModuleId, variant);
    const entry = makeEntry(
      cfg.modules as ModuleId[],
      cfg.variants,
    );
    const sigs = entry.modules.map((m) => sigOf(m, entry.variants[m] ?? "std"));
    const vote = new Int8Array(candles.length);
    for (let i = 0; i < candles.length; i++) {
      let sum = 0;
      for (const sg of sigs) sum += sg[i] ?? 0;
      vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
    }
    const exitCfg = cfg.exit ? exitConfigOf(cfg.exit) : FLIP_EXIT;
    const { exitSig, atrSeries } = resolveExitInputs(resolver, entry, exitCfg);
    const maxHoldCandles =
      exitCfg.maxHoldDays != null
        ? Math.max(
            1,
            Math.round(
              exitCfg.maxHoldDays * TIMEFRAME_META[tf].candlesPerDay,
            ),
          )
        : null;
    let gate: Int8Array | null = null;
    if (row.sourceKind === "selective") {
      const daily = await fetchCandles("1d", fetchCsv, coin);
      gate = buildDailyGate(daily.candles, candles);
    }
    let pos: DryPosition = parseDryPosition(positionJson);
    const startIdx = candles.findIndex((c) => c.t > lastCandleT);
    const newIdxs: number[] = [];
    if (initial) {
      const li = candles.length - 1;
      const lc = candles[li];
      if (lc) {
        evaluations.push({
          t: now,
          candleT: lc.t,
          price: lc.c,
          signal: vote[li] ?? 0,
          action: "Evaluasi awal dry run",
          reason:
            (vote[li] ?? 0) === 0
              ? "Tidak ada sinyal pada candle tutup terakhir — tidak ada posisi dibuka. Posisi pertama hanya bisa dibuka pada candle berikutnya bila sinyal muncul."
              : `Sinyal ${(vote[li] ?? 0) > 0 ? "long" : "short"} pada candle tutup terakhir — dicatat saja; eksekusi simulasi menunggu candle berikutnya (tanpa look-ahead).`,
          balance,
        });
        evalCount += 1;
        lastCandleT = lc.t;
        lastPrice = lc.c;
        curve.push({ t: lc.t, v: balance });
      }
    } else if (startIdx >= 0) {
      for (let i = startIdx; i < candles.length; i++) newIdxs.push(i);
      if (newIdxs.length > 1) {
        const firstNew = candles[newIdxs[0] ?? 0];
        evaluations.push({
          t: now,
          candleT: firstNew?.t ?? now,
          price: firstNew?.c ?? lastPrice,
          signal: 0,
          action: "Evaluasi terlewat ditandai",
          reason: `${newIdxs.length} candle tutup sejak evaluasi terakhir (jeda refresh/downtime) — semuanya dievaluasi sekarang secara berurutan, tidak diisi mundur diam-diam dan tidak ada yang dilewati.`,
          balance,
        });
      }
      for (const i of newIdxs) {
        const c = candles[i];
        const prev = candles[i - 1];
        if (!c || !prev) continue;
        let action = "Tidak ada aksi";
        let reason = "Sinyal datar — tetap tanpa posisi.";
        // 1) Mark the open position on this candle (stops first).
        let closedThisCandle = false;
        if (pos) {
          const isLong = pos.side > 0;
          let exitPrice: number | null = null;
          let exitReason = "";
          // Time stop: held for the max number of candles → close at
          // this candle's open proxy (the previous close).
          if (maxHoldCandles !== null) {
            const held = Math.round((c.t - pos.entryTime) / intervalMs);
            if (held >= maxHoldCandles) {
              exitPrice = prev.c;
              exitReason = "maxhold";
            }
          }
          if (exitPrice === null && (exitCfg.tpPct !== null || exitCfg.slPct !== null)) {
            const tpPrice =
              exitCfg.tpPct === null
                ? null
                : isLong
                  ? pos.entryPrice * (1 + exitCfg.tpPct / 100)
                  : pos.entryPrice * (1 - exitCfg.tpPct / 100);
            const slPrice =
              exitCfg.slPct === null
                ? null
                : isLong
                  ? pos.entryPrice * (1 - exitCfg.slPct / 100)
                  : pos.entryPrice * (1 + exitCfg.slPct / 100);
            const hitTp =
              tpPrice !== null &&
              (isLong ? c.h >= tpPrice : c.l <= tpPrice);
            const hitSl =
              slPrice !== null &&
              (isLong ? c.l <= slPrice : c.h >= slPrice);
            if (hitSl) {
              exitPrice = slPrice;
              exitReason = "sl";
            } else if (hitTp) {
              exitPrice = tpPrice;
              exitReason = "tp";
            }
          }
          if (
            exitPrice === null &&
            exitCfg.atrStopMult != null &&
            pos.atrAtEntry !== undefined &&
            pos.atrAtEntry > 0
          ) {
            const stopPx = isLong
              ? pos.entryPrice - exitCfg.atrStopMult * pos.atrAtEntry
              : pos.entryPrice + exitCfg.atrStopMult * pos.atrAtEntry;
            if (isLong ? c.l <= stopPx : c.h >= stopPx) {
              exitPrice = stopPx;
              exitReason = "atrstop";
            }
          }
          if (
            exitPrice === null &&
            exitCfg.trailActPct != null &&
            exitCfg.trailDistPct != null
          ) {
            const peakPx = isLong
              ? Math.max(pos.peakPrice ?? pos.entryPrice, c.h)
              : Math.min(pos.peakPrice ?? pos.entryPrice, c.l);
            pos.peakPrice = peakPx;
            const armed = isLong
              ? peakPx >= pos.entryPrice * (1 + exitCfg.trailActPct / 100)
              : peakPx <= pos.entryPrice * (1 - exitCfg.trailActPct / 100);
            if (armed) {
              const stopPx = isLong
                ? peakPx * (1 - exitCfg.trailDistPct / 100)
                : peakPx * (1 + exitCfg.trailDistPct / 100);
              if (isLong ? c.l <= stopPx : c.h >= stopPx) {
                exitPrice = stopPx;
                exitReason = "trailing";
              }
            }
          }
          if (exitPrice !== null) {
            applyReturn(pos.side * settings.leverage * (exitPrice / prev.c - 1) - fundLev);
            applyFee(1);
            trades.push({
              entryTime: pos.entryTime,
              exitTime: c.t,
              side: isLong ? "long" : "short",
              entryPrice: pos.entryPrice,
              exitPrice,
              pnlPct: pos.entryBalance > 0 ? balance / pos.entryBalance - 1 : 0,
              pnlUsd: balance - pos.entryBalance,
              exitReason,
              open: false,
            });
            action =
              exitReason === "sl"
                ? "Stop loss tersentuh"
                : exitReason === "tp"
                  ? "Take profit tersentuh"
                  : exitReason === "trailing"
                    ? "Trailing stop tersentuh"
                    : exitReason === "atrstop"
                      ? "Stop ATR tersentuh"
                      : "Batas waktu tercapai";
            reason = `Posisi ${isLong ? "long" : "short"} ditutup pada harga ${exitPrice.toFixed(4)} oleh aturan keluar ${exitReason} (termasuk fee sisi keluar).`;
            pos = null;
            closedThisCandle = true;
          } else {
            applyReturn(
              pos.side * settings.leverage * (c.c / prev.c - 1) - fundLev,
            );
            reason = `Posisi ${isLong ? "long" : "short"} ditahan; harga bergerak ke ${c.c}.`;
            action = "Tahan posisi";
          }
        }
        // 2) Decision from the PREVIOUS closed candle's signal,
        //    effective on this candle (same timing as runCombo).
        if (!closedThisCandle) {
          const v = vote[i - 1] ?? 0;
          const es = exitSig ? (exitSig[i - 1] ?? 0) : 0;
          let target: number;
          if (exitCfg.mode === "flat") {
            target = pos && v !== 0 && v !== pos.side ? 0 : v;
          } else if (exitCfg.mode === "indicator") {
            if (pos && ((pos.side > 0 && es < 0) || (pos.side < 0 && es > 0)))
              target = 0;
            else if (!pos) target = v;
            else target = pos.side;
          } else {
            target = v;
          }
          let blocked = "";
          if (row.sourceKind === "selective" && target !== 0 && target !== (pos?.side ?? 0)) {
            const g = gate ? (gate[i - 1] ?? 0) : 0;
            const dayKey = String(Math.floor(c.t / DAY_MS));
            const used = entriesByDay[dayKey] ?? 0;
            const cap = cfg.maxPerDay ?? 3;
            if (g === 0)
              blocked = "Gerbang rezim harian menutup hari ini (tren harian tidak jelas) — entri dibatalkan.";
            else if (g !== target)
              blocked = "Arah sinyal berlawanan dengan rezim harian — entri dibatalkan.";
            else if (used >= cap)
              blocked = `Batas ${cap} entri per hari sudah tercapai — entri dibatalkan.`;
            else entriesByDay[dayKey] = used + 1;
            if (blocked) target = pos?.side ?? 0;
          }
          if (target !== (pos?.side ?? 0)) {
            const units = Math.abs(target - (pos?.side ?? 0));
            if (pos) {
              applyFee(0); // closing fee charged below via units
              trades.push({
                entryTime: pos.entryTime,
                exitTime: c.t,
                side: pos.side > 0 ? "long" : "short",
                entryPrice: pos.entryPrice,
                exitPrice: prev.c,
                pnlPct: pos.entryBalance > 0 ? balance / pos.entryBalance - 1 : 0,
                pnlUsd: balance - pos.entryBalance,
                exitReason:
                  exitCfg.mode === "flat"
                    ? "flat"
                    : exitCfg.mode === "indicator"
                      ? "indicator"
                      : "signal",
                open: false,
              });
              pos = null;
            }
            applyFee(units);
            if (target !== 0) {
              pos = {
                side: target,
                entryPrice: prev.c,
                entryTime: c.t,
                entryBalance: balance,
                peakPrice: prev.c,
                atrAtEntry:
                  atrSeries !== null ? (atrSeries[i - 1] ?? 0) : undefined,
              };
              action = target > 0 ? "Buka long (simulasi)" : "Buka short (simulasi)";
              reason = `Sinyal candle sebelumnya ${target > 0 ? "long" : "short"} dieksekusi pada harga buka candle ini (${prev.c} → eksekusi di penutupan sebelumnya sebagai proksi buka), fee sisi masuk dikenakan.`;
            } else {
              action = "Tutup posisi (simulasi)";
              reason = "Sinyal berbalik/datar atau aturan keluar terpenuhi — posisi ditutup, fee sisi keluar dikenakan.";
            }
          } else if (blocked) {
            action = "Entri diblokir gerbang/batas";
            reason = blocked;
          } else if (!pos && target === 0 && !closedThisCandle) {
            action = "Tidak ada aksi";
            reason =
              row.sourceKind === "selective" && gate && (gate[i - 1] ?? 0) === 0
                ? "Gerbang rezim harian menutup hari ini dan tidak ada sinyal — hari datar, memang diharapkan pada mode selektif."
                : "Tidak ada sinyal pada candle sebelumnya — tetap tanpa posisi.";
          }
        }
        evaluations.push({
          t: now,
          candleT: c.t,
          price: c.c,
          signal: vote[i - 1] ?? 0,
          action,
          reason,
          balance,
        });
        evalCount += 1;
        lastCandleT = c.t;
        lastPrice = c.c;
        curve.push({ t: c.t, v: balance });
        positionJson = pos ? serializeDryPosition(pos) : "";
      }
    }
  }

  // Keep the audit log bounded but complete for recent history.
  const trimmedEvals = evaluations.slice(-120);
  const trimmedCurve = curve.slice(-500);
  await saveDryRow(ctx, row.id, {
    balance,
    evalCount,
    tradesJson: JSON.stringify(trades.slice(-200)),
    evaluationsJson: JSON.stringify(trimmedEvals),
    equityCurveJson: JSON.stringify(trimmedCurve),
    positionJson,
    lastCandleT,
    lastPrice,
    nextEvalAt: lastCandleT + 2 * intervalMs,
    stateJson: JSON.stringify({ ...state, entriesByDay }),
  });
}

async function loadSnapshot(
  ctx: Ctx,
  filterCoin?: CoinId,
  filterTf?: Timeframe,
): Promise<Snapshot> {
  await ensureCacheBackfill(ctx);
  const db = ctx.db<typeof schema>();
  let runs = await db
    .select()
    .from(schema.backtestRuns)
    .orderBy(desc(schema.backtestRuns.id))
    .limit(1);
  let run = runs[0];

  const runMatches = (r: typeof run) => {
    if (!r || !filterCoin || !filterTf) return true;
    const s = JSON.parse(r.settingsJson) as Settings;
    return (s.coin ?? "SOL") === filterCoin && (s.timeframe ?? "1d") === filterTf;
  };

  if (filterCoin && filterTf && !runMatches(run)) {
    const hit = await cacheLookupLatestByAsset<SearchCachePayload>(
      ctx,
      "search",
      filterCoin,
      filterTf,
    );
    if (hit) {
      await restoreSearchSnapshot(ctx, hit.result);
      runs = await db
        .select()
        .from(schema.backtestRuns)
        .orderBy(desc(schema.backtestRuns.id))
        .limit(1);
      run = runs[0];
    } else {
      run = undefined;
    }
  }

  let families = await loadFamilies(ctx);
  if (filterCoin && filterTf && (!families || families.coin !== filterCoin || families.timeframe !== filterTf)) {
    const hit = await cacheLookupLatestByAsset<RowsCachePayload>(
      ctx,
      "families",
      filterCoin,
      filterTf,
    );
    if (hit) {
      await restoreFamilyRows(ctx, hit.result);
      families = await loadFamilies(ctx);
    } else {
      families = null;
    }
  }

  let portfolio = await loadPortfolio(ctx);
  if (filterCoin && filterTf && (!portfolio || portfolio.coin !== filterCoin || portfolio.timeframe !== filterTf)) {
    const hit = await cacheLookupLatestByAsset<RowsCachePayload>(
      ctx,
      "portfolio",
      filterCoin,
      filterTf,
    );
    if (hit) {
      await restorePortfolioRows(ctx, hit.result);
      portfolio = await loadPortfolio(ctx);
    } else {
      portfolio = null;
    }
  }

  let selective = await loadSelective(ctx);
  if (filterCoin && (!selective || selective.coin !== filterCoin)) {
    const hit = await cacheLookupLatestByAsset<RowsCachePayload>(
      ctx,
      "selective",
      filterCoin,
    );
    if (hit) {
      await restoreSelectiveRows(ctx, hit.result);
      selective = await loadSelective(ctx);
    } else {
      selective = null;
    }
  }

  if (!run)
    return {
      run: null,
      results: [],
      crossValidation: null,
      families,
      portfolio,
      selective,
      dryRuns: await loadDryRuns(ctx),
      cache: { stats: await loadCacheStats(ctx), served: null },
    };
  const storedSettings = JSON.parse(run.settingsJson) as Settings;
  const rows = await db
    .select()
    .from(schema.strategyResults)
    .where(eq(schema.strategyResults.runId, run.id))
    .orderBy(desc(schema.strategyResults.apr));
  return {
    run: {
      id: run.id,
      runAt: run.runAt.toISOString(),
      source: run.source,
      candleCount: run.candleCount,
      firstDate: run.firstDate,
      lastDate: run.lastDate,
      combosTested: run.combosTested,
      settings: {
        ...storedSettings,
        // Runs stored before the timeframe existed were daily swing.
        timeframe: storedSettings.timeframe ?? "1d",
        // Runs stored before the coin picker existed were SOL.
        coin: storedSettings.coin ?? "SOL",
      },
      search: parseSearchJson(run.searchJson),
      benchmark: JSON.parse(run.benchmarkJson) as z.infer<
        typeof metricsShape
      >,
      winnerCurve: JSON.parse(run.winnerCurveJson) as {
        t: number;
        v: number;
      }[],
      benchmarkCurve: JSON.parse(run.benchmarkCurveJson) as {
        t: number;
        v: number;
      }[],
    },
    results: rows.map((r) => ({
      comboKey: r.comboKey,
      modules: JSON.parse(r.modulesJson) as string[],
      variants: JSON.parse(r.variantsJson) as Record<string, string>,
      exit: parseExitJson(r.exitJson),
      moduleCount: r.moduleCount,
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity,
    })),
    crossValidation: filterCoin && filterTf ? null : await loadCrossValidation(ctx),
    families,
    portfolio,
    selective,
    dryRuns: await loadDryRuns(ctx),
    cache: { stats: await loadCacheStats(ctx), served: null },
  };
}

const tradeRecordShape = z.object({
  entryTime: z.number(),
  exitTime: z.number(),
  side: z.string(),
  entryPrice: z.number(),
  exitPrice: z.number(),
  pnlPct: z.number(),
  cumPct: z.number(),
  exitReason: z.string(),
  open: z.boolean(),
});

const tradesResponseShape = z.object({
  mode: z.string(),
  key: z.string(),
  coin: z.string(),
  timeframe: z.string(),
  trades: z.array(tradeRecordShape),
  totalTrades: z.number(),
  wins: z.number(),
  losses: z.number(),
  winRate: z.number(),
  storedTrades: z.number(),
  storedWinRate: z.number(),
  matchesStored: z.boolean(),
  // True when this list came from the hasil-tersimpan store (the
  // first replay's stored result) instead of a fresh replay.
  fromCache: z.boolean(),
});

type TradesResponse = z.infer<typeof tradesResponseShape>;

function isoDayOf(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

// The candle window a stored run was evaluated on, reconstructed
// from a fresh fetch: sources only ever append at the end (monthly
// archives are immutable, the live tail grows forward), so the
// original window is the fresh set restricted to the run's stored
// dates and, when the fresh set runs past it, its first
// `candleCount` candles.
function replayWindow(
  candles: Candle[],
  firstDate: string,
  lastDate: string,
  count: number,
): Candle[] {
  const byDate = candles.filter((c) => {
    const d = isoDayOf(c.t);
    return d >= firstDate && d <= lastDate;
  });
  const set =
    byDate.length >= 200
      ? byDate
      : candles.filter((c) => isoDayOf(c.t) <= lastDate);
  return set.length > count ? set.slice(0, count) : set;
}

function exitConfigOf(x: ExitJson): ExitConfig {
  return {
    key: x.key,
    mode: x.mode as ExitConfig["mode"],
    indicator: (x.indicator as ModuleId | null) ?? null,
    tpPct: x.tpPct,
    slPct: x.slPct,
    label: x.label,
    short: x.short,
    family: x.family ?? null,
    ownVariant: x.ownVariant ?? false,
    trailActPct: x.trailActPct ?? null,
    trailDistPct: x.trailDistPct ?? null,
    maxHoldDays: x.maxHoldDays ?? null,
    atrStopMult: x.atrStopMult ?? null,
  };
}

function tradesResponseOf(
  mode: string,
  key: string,
  coin: string,
  timeframe: string,
  list: TradeRecord[],
  storedTrades: number,
  storedWinRate: number,
): TradesResponse {
  const wins = list.filter((t) => t.pnlPct > 0).length;
  const totalTrades = list.length;
  const winRate = totalTrades > 0 ? wins / totalTrades : 0;
  return {
    mode,
    key,
    coin,
    timeframe,
    trades: list,
    totalTrades,
    wins,
    losses: totalTrades - wins,
    winRate,
    storedTrades,
    storedWinRate,
    matchesStored:
      totalTrades === storedTrades &&
      Math.abs(winRate - storedWinRate) < 0.001,
    fromCache: false,
  };
}

// ------------------------------------------------- backtest result cache
//
// Hasil tersimpan (user request 2026-11-21): every backtest result is
// named by a deterministic key — SHA-256 over a canonical JSON of
// everything that determines it: the ENGINE VERSION, the mode, the
// asset/timeframe, the fully-decoded configuration + exit rule, the
// cost settings, and the DATA FINGERPRINT of the exact candle series
// used (candle count + first/last candle timestamps + source string;
// the basis family adds its funding-series fingerprint, selective
// mode adds its daily-gate series). A run* action computes the key
// first: a hit serves the stored result without re-running the
// engine; a miss computes exactly as before and stores the result.
// New candles change the fingerprint, so stale results can never be
// served as fresh — they simply miss and are recomputed.
//
// ⚠️ ENGINE_VERSION MUST be bumped on ANY change to the backtest
// engine's math (indicators, exit semantics, fee/funding handling,
// search funnel). Old cache rows then become unreachable by key —
// they are never served again — without needing deletion.
const ENGINE_VERSION = "eng-2026-11-21.1";

// Canonical JSON: object keys sorted at every depth, numbers
// normalized through 12-significant-digit rounding so the same
// logical value always serializes identically (0.5 vs 0.50, float
// dust from arithmetic). Written once, used by every mode — a
// per-mode canonicalization would eventually disagree with itself.
function canonicalJson(v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return "null";
    return JSON.stringify(Number(v.toPrecision(12)));
  }
  if (typeof v === "string" || typeof v === "boolean")
    return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (typeof v === "object") {
    const rec = v as Record<string, unknown>;
    const keys = Object.keys(rec).sort();
    return `{${keys
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(rec[k])}`)
      .join(",")}}`;
  }
  return "null";
}

// Pure-TS SHA-256 (action code cannot rely on node:crypto). Verified
// against the standard test vectors ("", "abc", the quick-brown-fox
// pangram, and 100k × "a" vs sha256sum) before shipping.
function sha256Hex(input: string): string {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const totalLen = (((bytes.length + 8) >> 6) + 1) << 6;
  const msg = new Uint8Array(totalLen);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const dv = new DataView(msg.buffer);
  dv.setUint32(totalLen - 4, bitLen >>> 0);
  dv.setUint32(totalLen - 8, Math.floor(bitLen / 4294967296));
  const w = new Int32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let block = 0; block < totalLen; block += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getInt32(block + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i]! + w[i]!) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((x) => (x >>> 0).toString(16).padStart(8, "0"))
    .join("");
}

type DataFingerprint = {
  candleCount: number;
  firstCandleT: number;
  lastCandleT: number;
  source: string;
  // Selective mode: the daily regime-gate series is a second input.
  daily?: { firstDate: string; lastDate: string; source: string };
  // Families/portfolio: the basis family's funding series is a
  // second input; its source string embeds the covered window.
  funding?: { source: string } | null;
};

function fingerprintOf(candles: Candle[], source: string): DataFingerprint {
  return {
    candleCount: candles.length,
    firstCandleT: candles[0]?.t ?? 0,
    lastCandleT: candles[candles.length - 1]?.t ?? 0,
    source,
  };
}

// The one key builder every mode uses. `parts` must carry mode,
// coin, timeframe, the decoded config (+ exit), the request cost
// settings, any mode extras (maxPerDay, cross-validation source,
// portfolio legs), and the data fingerprint.
function cacheKeyFor(parts: Record<string, unknown>): string {
  return sha256Hex(
    canonicalJson({ engineVersion: ENGINE_VERSION, ...parts }),
  );
}

type CacheHit<T> = { result: T; computedAt: Date };

async function cacheLookup<T>(
  ctx: Ctx,
  key: string,
): Promise<CacheHit<T> | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.backtestCache)
    .where(eq(schema.backtestCache.cacheKey, key))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  try {
    await db
      .update(schema.backtestCache)
      .set({ hitCount: row.hitCount + 1, lastHitAt: new Date() })
      .where(eq(schema.backtestCache.id, row.id));
  } catch {
    // Hit bookkeeping must never break serving the result.
  }
  return {
    result: JSON.parse(row.resultJson) as T,
    computedAt: row.computedAt,
  };
}

async function cacheLookupLatestByAsset<T>(
  ctx: Ctx,
  mode: string,
  coin: string,
  timeframe?: string,
): Promise<CacheHit<T> | null> {
  const db = ctx.db<typeof schema>();
  const conds = [
    eq(schema.backtestCache.mode, mode),
    eq(schema.backtestCache.coin, coin),
    isNull(schema.backtestCache.configKey),
  ];
  if (timeframe) conds.push(eq(schema.backtestCache.timeframe, timeframe));
  const rows = await db
    .select()
    .from(schema.backtestCache)
    .where(and(...conds))
    .orderBy(desc(schema.backtestCache.computedAt))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return {
    result: JSON.parse(row.resultJson) as T,
    computedAt: row.computedAt,
  };
}

type CacheEntry = {
  key: string;
  mode: string;
  coin: string;
  timeframe: string;
  configKey: string | null;
  config: unknown;
  settings: unknown;
  fingerprint: unknown;
  result: unknown;
  computedAt: Date;
};

async function cacheStore(
  ctx: Ctx,
  e: CacheEntry,
  opts?: { prune?: boolean },
): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db
    .insert(schema.backtestCache)
    .values({
      cacheKey: e.key,
      mode: e.mode,
      coin: e.coin,
      timeframe: e.timeframe,
      configKey: e.configKey,
      configJson: JSON.stringify(e.config ?? {}),
      settingsJson: JSON.stringify(e.settings ?? {}),
      fingerprint: JSON.stringify(e.fingerprint ?? {}),
      resultJson: JSON.stringify(e.result),
      computedAt: e.computedAt,
      engineVersion: ENGINE_VERSION,
      hitCount: 0,
      lastHitAt: null,
    })
    .onConflictDoNothing({ target: schema.backtestCache.cacheKey });
  if (opts?.prune !== false)
    await pruneCacheGroup(ctx, e.mode, e.coin, e.timeframe);
}

// Retention: keep the 3 newest distinct data fingerprints per
// (mode, coin, timeframe); rows of older fingerprints are deleted.
// Snapshot tables, wide-search runs, and dry runs are never touched
// by retention — it only prunes this cache table.
async function pruneCacheGroup(
  ctx: Ctx,
  mode: string,
  coin: string,
  timeframe: string,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({
      fingerprint: schema.backtestCache.fingerprint,
      computedAt: schema.backtestCache.computedAt,
    })
    .from(schema.backtestCache)
    .where(
      and(
        eq(schema.backtestCache.mode, mode),
        eq(schema.backtestCache.coin, coin),
        eq(schema.backtestCache.timeframe, timeframe),
      ),
    );
  const newestByFp = new Map<string, number>();
  for (const r of rows) {
    const t = r.computedAt.getTime();
    if (t > (newestByFp.get(r.fingerprint) ?? -1))
      newestByFp.set(r.fingerprint, t);
  }
  if (newestByFp.size <= 3) return;
  const keep = new Set(
    [...newestByFp.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([fp]) => fp),
  );
  const stale = [...newestByFp.keys()].filter((fp) => !keep.has(fp));
  if (stale.length === 0) return;
  await db
    .delete(schema.backtestCache)
    .where(
      and(
        eq(schema.backtestCache.mode, mode),
        eq(schema.backtestCache.coin, coin),
        eq(schema.backtestCache.timeframe, timeframe),
        inArray(schema.backtestCache.fingerprint, stale),
      ),
    );
}

async function loadCacheStats(
  ctx: Ctx,
): Promise<{ total: number; byMode: Record<string, number> }> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({
      mode: schema.backtestCache.mode,
      n: sql<number>`count(*)`,
    })
    .from(schema.backtestCache)
    .groupBy(schema.backtestCache.mode);
  const byMode: Record<string, number> = {};
  let total = 0;
  for (const r of rows) {
    byMode[r.mode] = r.n;
    total += r.n;
  }
  return { total, byMode };
}

// In-process memo of precomputed variant signal series, shared
// across modes within the same server process: the series for one
// (asset, timeframe, exact candle fingerprint) are a pure function
// of the candles, so a later mode (cross-validation after a search,
// the portfolio trend leg, a trade replay) reuses them instead of
// recomputing. Keyed by the exact candle fingerprint — different
// candles can never receive another set's signals.
const variantSignalMemo = new Map<
  string,
  { fp: string; signals: Map<string, Int8Array> }
>();

function memoVariantSignals(
  coinId: string,
  tf: string,
  candles: Candle[],
): Map<string, Int8Array> {
  const fp = `${candles.length}|${candles[0]?.t ?? 0}|${candles[candles.length - 1]?.t ?? 0}`;
  const key = `${coinId}|${tf}`;
  const hit = variantSignalMemo.get(key);
  if (hit && hit.fp === fp) return hit.signals;
  const signals = buildVariantSignals(candles);
  variantSignalMemo.set(key, { fp, signals });
  while (variantSignalMemo.size > 4) {
    const oldest = variantSignalMemo.keys().next().value;
    if (oldest === undefined) break;
    variantSignalMemo.delete(oldest);
  }
  return signals;
}

// Same memo idea for the wide search's 120-variant resolver: chunk
// drivers rebuild it on every advance call today; with the memo, a
// chunk pays that build only when the candle set actually changed.
let wideResolverMemo: { key: string; resolver: SignalResolver } | null =
  null;

function memoWideResolver(
  coinId: string,
  tf: string,
  candles: Candle[],
): SignalResolver {
  const key = `${coinId}|${tf}|${candles.length}|${candles[0]?.t ?? 0}|${candles[candles.length - 1]?.t ?? 0}`;
  if (wideResolverMemo && wideResolverMemo.key === key)
    return wideResolverMemo.resolver;
  const resolver = makeSignalResolver(candles);
  wideResolverMemo = { key, resolver };
  return resolver;
}

// ---- cache payloads & snapshot restore
//
// A mode's header cache row stores everything needed to rewrite
// that mode's snapshot tables verbatim, so a cache hit produces a
// snapshot identical to the one the original computation produced
// (including its original runAt — the stored result keeps its real
// compute time, never a fresh-looking one).

type SearchCachePayload = {
  run: {
    runAt: string;
    source: string;
    candleCount: number;
    firstDate: string;
    lastDate: string;
    combosTested: number;
    settingsJson: string;
    searchJson: string;
    benchmarkJson: string;
    winnerCurveJson: string;
    benchmarkCurveJson: string;
  };
  results: Array<{
    comboKey: string;
    modulesJson: string;
    variantsJson: string;
    exitKey: string;
    exitJson: string;
    moduleCount: number;
    totalReturn: number;
    apr: number;
    ret2023: number;
    ret2024: number;
    ret2025: number;
    ret2026: number;
    maxDrawdown: number;
    winRate: number;
    trades: number;
    sharpe: number;
    finalEquity: number;
  }>;
};

type RowsCachePayload = {
  runAt: string;
  rows: Array<Record<string, unknown>>;
};

async function restoreSearchSnapshot(
  ctx: Ctx,
  payload: SearchCachePayload,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  // Mirror executeSearch's storage effects exactly: a new search
  // snapshot replaces the old one and clears the validation +
  // portfolio that belonged to it.
  await db.delete(schema.strategyResults);
  await db.delete(schema.backtestRuns);
  await db.delete(schema.crossValidationResults);
  await db.delete(schema.portfolioResults);
  const inserted = await db
    .insert(schema.backtestRuns)
    .values({
      runAt: new Date(payload.run.runAt),
      source: payload.run.source,
      candleCount: payload.run.candleCount,
      firstDate: payload.run.firstDate,
      lastDate: payload.run.lastDate,
      combosTested: payload.run.combosTested,
      settingsJson: payload.run.settingsJson,
      searchJson: payload.run.searchJson,
      benchmarkJson: payload.run.benchmarkJson,
      winnerCurveJson: payload.run.winnerCurveJson,
      benchmarkCurveJson: payload.run.benchmarkCurveJson,
    })
    .returning({ id: schema.backtestRuns.id });
  const runRow = inserted[0];
  if (!runRow)
    throw new Error("Gagal memulihkan hasil pencarian tersimpan.");
  const statements: BatchItem<"sqlite">[] = payload.results.map((r) =>
    db.insert(schema.strategyResults).values({ runId: runRow.id, ...r }),
  );
  for (let i = 0; i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head) await db.batch([head, ...rest]);
  }
}

async function restoreSelectiveRows(
  ctx: Ctx,
  payload: RowsCachePayload,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db.delete(schema.selectiveResults);
  type Ins = typeof schema.selectiveResults.$inferInsert;
  const statements: BatchItem<"sqlite">[] = payload.rows.map((r) =>
    db
      .insert(schema.selectiveResults)
      .values({ ...(r as Ins), runAt: new Date(payload.runAt) }),
  );
  for (let i = 0; i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head) await db.batch([head, ...rest]);
  }
}

async function restoreFamilyRows(
  ctx: Ctx,
  payload: RowsCachePayload,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db.delete(schema.familyResults);
  type Ins = typeof schema.familyResults.$inferInsert;
  const statements: BatchItem<"sqlite">[] = payload.rows.map((r) =>
    db
      .insert(schema.familyResults)
      .values({ ...(r as Ins), runAt: new Date(payload.runAt) }),
  );
  for (let i = 0; i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head) await db.batch([head, ...rest]);
  }
}

async function restorePortfolioRows(
  ctx: Ctx,
  payload: RowsCachePayload,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db.delete(schema.portfolioResults);
  type Ins = typeof schema.portfolioResults.$inferInsert;
  const statements: BatchItem<"sqlite">[] = payload.rows.map((r) =>
    db
      .insert(schema.portfolioResults)
      .values({ ...(r as Ins), runAt: new Date(payload.runAt) }),
  );
  for (let i = 0; i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head) await db.batch([head, ...rest]);
  }
}

// One-time, idempotent, read-only-on-snapshots backfill: the
// snapshots that already exist when this feature ships are
// registered into the cache (computed_at = their original runAt,
// fingerprint rebuilt from their own stored metadata), so a repeat
// run of a still-current snapshot can be served instead of
// recomputed. Best-effort by design: anything that fails to
// register is simply recomputed once on its next run. Per-config
// rows are NOT backfilled (they are written by fresh computations
// from now on); cross-validation rows ARE, because that mode's
// cache is read per asset.
let cacheBackfillDone = false;

async function ensureCacheBackfill(ctx: Ctx): Promise<void> {
  if (cacheBackfillDone) return;
  cacheBackfillDone = true;
  try {
    const db = ctx.db<typeof schema>();
    const storedFp = (
      candleCount: number,
      firstDate: string,
      lastDate: string,
      source: string,
    ): DataFingerprint => ({
      candleCount,
      firstCandleT: Date.parse(`${firstDate}T00:00:00Z`),
      lastCandleT: Date.parse(`${lastDate}T00:00:00Z`),
      source,
    });
    const costsOf = (s: Settings) => ({
      feePct: s.feePct,
      fundingPctPerDay: s.fundingPctPerDay,
      leverage: s.leverage,
    });

    // ---- main search snapshot → header row
    const runs = await db
      .select()
      .from(schema.backtestRuns)
      .orderBy(desc(schema.backtestRuns.id))
      .limit(1);
    const run = runs[0];
    if (run) {
      const s = JSON.parse(run.settingsJson) as Settings;
      const costs = costsOf(s);
      const coin = s.coin ?? "SOL";
      const tf = s.timeframe ?? "1d";
      const fp = storedFp(
        run.candleCount,
        run.firstDate,
        run.lastDate,
        run.source,
      );
      const resultRows = await db
        .select()
        .from(schema.strategyResults)
        .where(eq(schema.strategyResults.runId, run.id));
      const payload: SearchCachePayload = {
        run: {
          runAt: run.runAt.toISOString(),
          source: run.source,
          candleCount: run.candleCount,
          firstDate: run.firstDate,
          lastDate: run.lastDate,
          combosTested: run.combosTested,
          settingsJson: run.settingsJson,
          searchJson: run.searchJson,
          benchmarkJson: run.benchmarkJson,
          winnerCurveJson: run.winnerCurveJson,
          benchmarkCurveJson: run.benchmarkCurveJson,
        },
        results: resultRows.map((r) => ({
          comboKey: r.comboKey,
          modulesJson: r.modulesJson,
          variantsJson: r.variantsJson,
          exitKey: r.exitKey,
          exitJson: r.exitJson,
          moduleCount: r.moduleCount,
          totalReturn: r.totalReturn,
          apr: r.apr,
          ret2023: r.ret2023,
          ret2024: r.ret2024,
          ret2025: r.ret2025,
          ret2026: r.ret2026,
          maxDrawdown: r.maxDrawdown,
          winRate: r.winRate,
          trades: r.trades,
          sharpe: r.sharpe,
          finalEquity: r.finalEquity,
        })),
      };
      await cacheStore(
        ctx,
        {
          key: cacheKeyFor({
            mode: "search",
            coin,
            timeframe: tf,
            config: null,
            settings: costs,
            fingerprint: fp,
          }),
          mode: "search",
          coin,
          timeframe: tf,
          configKey: null,
          config: null,
          settings: costs,
          fingerprint: fp,
          result: payload,
          computedAt: run.runAt,
        },
        { prune: false },
      );
    }

    // ---- families snapshot → header row
    const famRows = await db
      .select()
      .from(schema.familyResults)
      .orderBy(asc(schema.familyResults.id));
    const fHead = famRows[0];
    if (fHead) {
      const s = JSON.parse(fHead.settingsJson) as Settings;
      const costs = costsOf(s);
      const gridRow = famRows.find((r) => r.family === "grid") ?? fHead;
      const basisRow = famRows.find(
        (r) => r.family === "basis" && r.fundingSource !== "",
      );
      const fp: DataFingerprint = {
        ...storedFp(
          gridRow.candleCount,
          gridRow.firstDate,
          gridRow.lastDate,
          gridRow.source,
        ),
        funding: basisRow ? { source: basisRow.fundingSource } : null,
      };
      const payload: RowsCachePayload = {
        runAt: fHead.runAt.toISOString(),
        rows: famRows.map((r) => {
          const { id: _id, runAt: _runAt, ...rest } = r;
          return rest;
        }),
      };
      await cacheStore(
        ctx,
        {
          key: cacheKeyFor({
            mode: "families",
            coin: fHead.coin,
            timeframe: fHead.timeframe,
            config: null,
            settings: costs,
            fingerprint: fp,
          }),
          mode: "families",
          coin: fHead.coin,
          timeframe: fHead.timeframe,
          configKey: null,
          config: null,
          settings: costs,
          fingerprint: fp,
          result: payload,
          computedAt: fHead.runAt,
        },
        { prune: false },
      );
    }

    // ---- selective snapshot → header row
    const selRows = await db
      .select()
      .from(schema.selectiveResults)
      .orderBy(asc(schema.selectiveResults.id));
    const sHead = selRows[0];
    if (sHead) {
      const s = JSON.parse(sHead.settingsJson) as Settings;
      const costs = costsOf(s);
      const fp: DataFingerprint = {
        ...storedFp(
          sHead.candleCount,
          sHead.firstDate,
          sHead.lastDate,
          sHead.source,
        ),
        daily: {
          firstDate: sHead.firstDate,
          lastDate: sHead.lastDate,
          source: sHead.dailySource,
        },
      };
      const payload: RowsCachePayload = {
        runAt: sHead.runAt.toISOString(),
        rows: selRows.map((r) => {
          const { id: _id, runAt: _runAt, ...rest } = r;
          return rest;
        }),
      };
      await cacheStore(
        ctx,
        {
          key: cacheKeyFor({
            mode: "selective",
            coin: sHead.coin,
            timeframe: "1h",
            config: null,
            settings: costs,
            extra: { maxPerDay: sHead.maxPerDay },
            fingerprint: fp,
          }),
          mode: "selective",
          coin: sHead.coin,
          timeframe: "1h",
          configKey: null,
          config: null,
          settings: costs,
          fingerprint: fp,
          result: payload,
          computedAt: sHead.runAt,
        },
        { prune: false },
      );
    }

    // ---- cross-validation snapshot → one row per target asset
    const cvRows = await db
      .select()
      .from(schema.crossValidationResults)
      .orderBy(asc(schema.crossValidationResults.id));
    const cHead = cvRows[0];
    if (cHead) {
      const s = JSON.parse(cHead.settingsJson) as Settings;
      const costs = costsOf(s);
      const config = {
        modules: JSON.parse(cHead.modulesJson) as string[],
        variants: JSON.parse(cHead.variantsJson) as Record<string, string>,
        exit: parseExitJson(cHead.exitJson),
      };
      for (const r of cvRows) {
        if (r.error) continue;
        const fp = storedFp(r.candleCount, r.firstDate, r.lastDate, r.source);
        const rowOut = {
          coin: r.coin,
          source: r.source,
          candleCount: r.candleCount,
          firstDate: r.firstDate,
          lastDate: r.lastDate,
          totalReturn: r.totalReturn,
          apr: r.apr,
          ret2023: r.ret2023,
          ret2024: r.ret2024,
          ret2025: r.ret2025,
          ret2026: r.ret2026,
          maxDrawdown: r.maxDrawdown,
          winRate: r.winRate,
          trades: r.trades,
          sharpe: r.sharpe,
          finalEquity: r.finalEquity,
          benchmarkTotal: r.benchmarkTotal,
          yearsPositive: r.yearsPositive,
          yearsWithData: r.yearsWithData,
          yearsList: JSON.parse(r.yearsListJson) as number[],
          passed: r.passed === 1,
          error: null,
        };
        await cacheStore(
          ctx,
          {
            key: cacheKeyFor({
              mode: "crossvalidation",
              coin: r.coin,
              timeframe: cHead.timeframe,
              config,
              settings: costs,
              extra: {
                sourceCoin: cHead.sourceCoin,
                sourceTimeframe: cHead.timeframe,
              },
              fingerprint: fp,
            }),
            mode: "crossvalidation",
            coin: r.coin,
            timeframe: cHead.timeframe,
            configKey: null,
            config,
            settings: costs,
            fingerprint: fp,
            result: rowOut,
            computedAt: r.runAt,
          },
          { prune: false },
        );
      }
    }

    // ---- portfolio snapshot → header row
    const pRows = await db
      .select()
      .from(schema.portfolioResults)
      .orderBy(asc(schema.portfolioResults.id));
    const pHead = pRows[0];
    if (pHead) {
      const s = JSON.parse(pHead.settingsJson) as Settings;
      const costs = costsOf(s);
      const legsRow = pRows.find((r) => r.legsJson !== "[]") ?? pHead;
      const legs = JSON.parse(legsRow.legsJson) as Array<{
        leg: string;
        configKey: string;
      }>;
      const trendLeg = legs.find((l) => l.leg === "trend");
      const config = {
        trendComboKey: trendLeg?.configKey ?? "",
        trendSourceCoin: pHead.trendSourceCoin,
        trendSourceTimeframe: pHead.trendSourceTimeframe,
      };
      const fp: DataFingerprint = {
        ...storedFp(
          pHead.candleCount,
          pHead.firstDate,
          pHead.lastDate,
          pHead.source,
        ),
        funding: pHead.fundingSource
          ? { source: pHead.fundingSource }
          : null,
      };
      const payload: RowsCachePayload = {
        runAt: pHead.runAt.toISOString(),
        rows: pRows.map((r) => {
          const { id: _id, runAt: _runAt, ...rest } = r;
          return rest;
        }),
      };
      await cacheStore(
        ctx,
        {
          key: cacheKeyFor({
            mode: "portfolio",
            coin: pHead.coin,
            timeframe: pHead.timeframe,
            config,
            settings: costs,
            fingerprint: fp,
          }),
          mode: "portfolio",
          coin: pHead.coin,
          timeframe: pHead.timeframe,
          configKey: null,
          config,
          settings: costs,
          fingerprint: fp,
          result: payload,
          computedAt: pHead.runAt,
        },
        { prune: false },
      );
    }
  } catch {
    // Best-effort only — see the note above.
  }
}

// ---------------------------------------------------------------- actions

type SearchArgs = {
  feePct: number;
  fundingPctPerDay: number;
  leverage: number;
};

// Runs the full staged search for one asset/timeframe and stores the
// result as the new main snapshot (replacing the previous run). Any
// stored cross-asset validation is cleared: its configuration under
// test belonged to the replaced snapshot.
async function executeSearch(
  ctx: Ctx,
  coin: CoinDef,
  tf: Timeframe,
  s: SearchArgs,
  preloaded?: { candles: Candle[]; source: string },
): Promise<void> {
  const settings: Settings = {
    feePct: s.feePct,
    fundingPctPerDay: s.fundingPctPerDay,
    leverage: s.leverage,
    timeframe: tf,
    coin: coin.id,
  };
  const exitCatalog = exitCatalogFor(tf);
  const fetchCsv: FetchCsv = async (url) => {
    const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
      url,
    });
    return res.csv;
  };
  const { candles, source } =
    preloaded ?? (await fetchCandles(tf, fetchCsv, coin));
  if (candles.length < 300) {
    throw new Error(
      "Data candle tidak cukup untuk backtest pada timeframe ini. Coba lagi sebentar.",
    );
  }
  const variantSignals = memoVariantSignals(coin.id, tf, candles);
  const benchmark = runBenchmark(candles);
  const cx = buildCandleCtx(candles);
  const ev = makeEvaluator(cx, variantSignals, candles, settings);
  const evaluated = ev.evaluated;

  const { stageA, stageB, stageC } = runStagedSearch(ev, exitCatalog);

  const all = [...evaluated.values()].sort((a, b) => b.apr - a.apr);
  const winner = all[0];
  if (!winner) throw new Error("Tidak ada konfigurasi yang terhitung.");
  const stored = all.slice(0, 500);

  // Recompute the winner with its equity curve.
  const winnerEntry = makeEntry(
    winner.modules as ModuleId[],
    winner.variants,
  );
  const winnerExitSig =
    winner.exit.mode === "indicator" && winner.exit.indicator
      ? ev.sigOf(winner.exit.indicator, "std")
      : null;
  const winnerFull = runCombo(
    cx,
    ev.voteOf(winnerEntry),
    winner.exit,
    winnerExitSig,
    settings,
    true,
    candles,
  );

  const search: SearchJson = {
    totalConfigs: evaluated.size,
    stageA,
    stageB,
    stageC,
    variantSignals: variantSignals.size,
    exitConfigs: exitCatalog.length,
    timeframe: tf,
    candlesPerDay: TIMEFRAME_META[tf].candlesPerDay,
    coin: coin.id,
  };

  const firstDate = new Date(candles[0]?.t ?? coin.startMs)
    .toISOString()
    .slice(0, 10);
  const lastDate = new Date(candles[candles.length - 1]?.t ?? Date.now())
    .toISOString()
    .slice(0, 10);
  const benchmarkMetrics = {
    totalReturn: benchmark.totalReturn,
    apr: benchmark.apr,
    ret2023: benchmark.ret2023,
    ret2024: benchmark.ret2024,
    ret2025: benchmark.ret2025,
    ret2026: benchmark.ret2026,
    maxDrawdown: benchmark.maxDrawdown,
  };

  const db = ctx.db<typeof schema>();
  await db.delete(schema.strategyResults);
  await db.delete(schema.backtestRuns);
  await db.delete(schema.crossValidationResults);
  await db.delete(schema.portfolioResults);
  const inserted = await db
    .insert(schema.backtestRuns)
    .values({
      runAt: new Date(),
      source,
      candleCount: candles.length,
      firstDate,
      lastDate,
      combosTested: evaluated.size,
      settingsJson: JSON.stringify(settings),
      searchJson: JSON.stringify(search),
      benchmarkJson: JSON.stringify(benchmarkMetrics),
      winnerCurveJson: JSON.stringify(winnerFull.curve),
      benchmarkCurveJson: JSON.stringify(benchmark.curve),
    })
    .returning({ id: schema.backtestRuns.id });
  const runRow = inserted[0];
  if (!runRow) throw new Error("Gagal menyimpan hasil backtest.");

  const statements: BatchItem<"sqlite">[] = stored.map((c) =>
    db.insert(schema.strategyResults).values({
      runId: runRow.id,
      comboKey: c.comboKey,
      modulesJson: JSON.stringify(c.modules),
      variantsJson: JSON.stringify(c.variants),
      exitKey: c.exit.key,
      exitJson: JSON.stringify(exitToJson(c.exit)),
      moduleCount: c.modules.length,
      totalReturn: c.totalReturn,
      apr: c.apr,
      ret2023: c.ret2023,
      ret2024: c.ret2024,
      ret2025: c.ret2025,
      ret2026: c.ret2026,
      maxDrawdown: c.maxDrawdown,
      winRate: c.winRate,
      trades: c.trades,
      sharpe: c.sharpe,
      finalEquity: c.finalEquity,
    }),
  );
  // Batch in chunks; drizzle batch needs a non-empty tuple.
  for (let i = 0; i < statements.length; i += 100) {
    const chunk = statements.slice(i, i + 100);
    const [head, ...rest] = chunk;
    if (head) await db.batch([head, ...rest]);
  }
}

// ------------------------------------------------- wide run engine

type WideCounts = {
  planned: Record<string, number>;
  executed: Record<string, number>;
};

function parseWideCounts(raw: string): WideCounts {
  try {
    const p = JSON.parse(raw) as Partial<WideCounts>;
    return { planned: p.planned ?? {}, executed: p.executed ?? {} };
  } catch {
    return { planned: {}, executed: {} };
  }
}

function buildWideVote(
  resolver: SignalResolver,
  modules: ModuleId[],
  variants: Record<string, string>,
  end: number,
): Int8Array {
  const vote = new Int8Array(end);
  const first = modules[0];
  if (modules.length === 1 && first) {
    const s = resolver.sigOf(first, variants[first] ?? "std");
    vote.set(s.subarray(0, end));
    return vote;
  }
  const sigs = modules.map((m) => resolver.sigOf(m, variants[m] ?? "std"));
  for (let i = 0; i < end; i++) {
    let sum = 0;
    for (const sg of sigs) sum += sg[i] ?? 0;
    vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
  }
  return vote;
}

// Stage-A window for two-stage runs: every candle whose UTC year is
// ≤ 2024 (the full history's first two years).
function stageAWindowEnd(candles: Candle[]): number {
  for (let i = 0; i < candles.length; i++) {
    const cd = candles[i];
    if (cd && new Date(cd.t).getUTCFullYear() > 2024) return i;
  }
  return candles.length;
}

function wideCandidateValues(
  runId: number,
  stage: string,
  c: WideCandidate,
): typeof schema.wideResults.$inferInsert {
  return {
    runId,
    stage,
    category: c.category,
    comboKey: c.comboKey,
    modulesJson: JSON.stringify(c.modules),
    variantsJson: JSON.stringify(c.variants),
    exitKey: c.exit.key,
    exitJson: JSON.stringify(exitToJson(c.exit)),
    exitFamily: c.family,
    moduleCount: c.modules.length,
    totalReturn: c.metrics.totalReturn,
    apr: c.metrics.apr,
    ret2023: c.metrics.ret2023,
    ret2024: c.metrics.ret2024,
    ret2025: c.metrics.ret2025,
    ret2026: c.metrics.ret2026,
    maxDrawdown: c.metrics.maxDrawdown,
    winRate: c.metrics.winRate,
    trades: c.metrics.trades,
    sharpe: c.metrics.sharpe,
    finalEquity: c.metrics.finalEquity,
  };
}

function wideRowToCandidate(r: WideResultRow): WideCandidate {
  const exit = exitConfigOf(parseExitJson(r.exitJson));
  return {
    comboKey: r.comboKey,
    modules: JSON.parse(r.modulesJson) as string[],
    variants: JSON.parse(r.variantsJson) as Record<string, string>,
    exit,
    category: r.category,
    family: r.exitFamily || (exit.family ?? ""),
    metrics: {
      totalReturn: r.totalReturn,
      apr: r.apr,
      ret2023: r.ret2023,
      ret2024: r.ret2024,
      ret2025: r.ret2025,
      ret2026: r.ret2026,
      maxDrawdown: r.maxDrawdown,
      winRate: r.winRate,
      trades: r.trades,
      sharpe: r.sharpe,
      finalEquity: r.finalEquity,
    },
  };
}

// Merge one chunk's candidates into the stored set of one run+stage,
// applying that stage's storage rule (stage "a": top 5.000 per
// category, no family cap; "final": category 1 complete, others top
// 200 with the 40% exit-family cap).
async function mergeWideChunk(
  ctx: Ctx,
  runId: number,
  stage: string,
  byCategory: Map<number, WideCandidate[]>,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  for (const [category, chunkCands] of byCategory) {
    if (chunkCands.length === 0) continue;
    const stored = await db
      .select()
      .from(schema.wideResults)
      .where(eq(schema.wideResults.runId, runId));
    const byKey = new Map<string, WideCandidate>();
    for (const r of stored) {
      if (r.stage === stage && r.category === category) {
        byKey.set(r.comboKey, wideRowToCandidate(r));
      }
    }
    for (const c of chunkCands) byKey.set(c.comboKey, c);
    const merged = [...byKey.values()];
    let kept: WideCandidate[];
    if (stage === "a") {
      kept = pruneWideCandidates(merged, 5000, false);
    } else if (category === 1) {
      kept = [...merged].sort((a, b) => b.metrics.apr - a.metrics.apr);
    } else {
      kept = pruneWideCandidates(merged, 200, true);
    }
    await db
      .delete(schema.wideResults)
      .where(
        and(
          eq(schema.wideResults.runId, runId),
          eq(schema.wideResults.stage, stage),
          eq(schema.wideResults.category, category),
        ),
      );
    const inserts = kept.map((c) => wideCandidateValues(runId, stage, c));
    for (let i = 0; i < inserts.length; i += 100) {
      const chunk = inserts.slice(i, i + 100);
      const [head, ...rest] = chunk;
      if (head) {
        await db.batch([
          db.insert(schema.wideResults).values(head),
          ...rest.map((v) => db.insert(schema.wideResults).values(v)),
        ]);
      }
    }
  }
}

// Finalize a wide run: replay the overall winner through runCombo
// for its equity curve, store the benchmark, mark the run done.
async function finalizeWideRun(
  ctx: Ctx,
  runId: number,
  candles: Candle[],
  resolver: SignalResolver,
  settings: Settings,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.wideResults)
    .where(eq(schema.wideResults.runId, runId));
  const finalRows = rows
    .filter((r) => r.stage === "final")
    .sort((a, b) => b.apr - a.apr);
  const winner = finalRows[0];
  if (!winner) {
    await db
      .update(schema.wideRuns)
      .set({
        status: "error",
        error: "Tidak ada hasil final yang tersimpan untuk run ini.",
        updatedAt: new Date(),
      })
      .where(eq(schema.wideRuns.id, runId));
    return;
  }
  const modules = JSON.parse(winner.modulesJson) as ModuleId[];
  const variants = JSON.parse(winner.variantsJson) as Record<string, string>;
  const exitCfg = exitConfigOf(parseExitJson(winner.exitJson));
  const entry = { modules, variants };
  const { exitSig, atrSeries } = resolveExitInputs(resolver, entry, exitCfg);
  const vote = buildWideVote(resolver, modules, variants, candles.length);
  const cx = buildCandleCtx(candles);
  const full = runCombo(
    cx,
    vote,
    exitCfg,
    exitSig,
    settings,
    true,
    candles,
    false,
    atrSeries,
  );
  const benchmark = runBenchmark(candles);
  await db
    .update(schema.wideRuns)
    .set({
      status: "done",
      stage: "done",
      winnerCurveJson: JSON.stringify(full.curve),
      benchmarkCurveJson: JSON.stringify(benchmark.curve),
      benchmarkJson: JSON.stringify({
        totalReturn: benchmark.totalReturn,
        apr: benchmark.apr,
        ret2023: benchmark.ret2023,
        ret2024: benchmark.ret2024,
        ret2025: benchmark.ret2025,
        ret2026: benchmark.ret2026,
        maxDrawdown: benchmark.maxDrawdown,
      }),
      updatedAt: new Date(),
    })
    .where(eq(schema.wideRuns.id, runId));
}

// Process one bounded chunk of a wide run (target ≤ ±45 s of
// evaluation, hard pair cap). Safe to call repeatedly and after a
// restart: all progress lives on the run row + result tables.
async function processWideChunk(
  ctx: Ctx,
  run: WideRunRow,
  budgetMs: number,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const settings = JSON.parse(run.settingsJson) as Settings;
  const coin = coinOf(run.coin);
  const tf = run.timeframe as Timeframe;
  const fetchCsv: FetchCsv = async (url) => {
    const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
      url,
    });
    return res.csv;
  };
  const { candles } = await fetchCandles(tf, fetchCsv, coin);
  if (candles.length < 300) {
    throw new Error(
      "Data candle tidak cukup untuk pencarian luas pada timeframe ini.",
    );
  }
  const resolver = memoWideResolver(coin.id, tf, candles);
  const candlesPerDay = TIMEFRAME_META[tf].candlesPerDay;
  const feeLev = (settings.feePct / 100) * settings.leverage;
  const fundLev =
    (settings.fundingPctPerDay / 100 / candlesPerDay) * settings.leverage;
  const lev = settings.leverage;
  const startedAt = Date.now();
  const PAIR_CAP = 5_000_000;

  if (run.stage === "main") {
    const windowEnd =
      run.stageMode === "two" ? stageAWindowEnd(candles) : candles.length;
    const wctx = buildWideCtx(candles, windowEnd, candlesPerDay);
    const counts = parseWideCounts(run.countsJson);
    let executed = run.combosExecuted;
    let st = wideStateAt(run.cursorEntry);
    const byCategory = new Map<number, WideCandidate[]>();
    let pairs = 0;
    let sinceCheck = 0;
    while (!st.done) {
      const entry = wideEntryFromState(st);
      const vote = buildWideVote(resolver, entry.modules, entry.variants, windowEnd);
      const category = categoryOfSize(entry.size);
      const catKey = String(category);
      for (const exitCfg of entry.exits) {
        const { exitSig, atrSeries } = resolveExitInputs(
          resolver,
          entry,
          exitCfg,
        );
        const m = runWideSim(
          wctx,
          vote,
          exitCfg,
          exitSig,
          atrSeries,
          feeLev,
          fundLev,
          lev,
        );
        pairs += 1;
        executed += 1;
        counts.executed[catKey] = (counts.executed[catKey] ?? 0) + 1;
        const cand: WideCandidate = {
          comboKey: `${entryKeyOf(entry.modules, entry.variants)}|${exitCfg.key}`,
          modules: entry.modules,
          variants: entry.variants,
          exit: exitCfg,
          category,
          family: exitCfg.family ?? "",
          metrics: m,
        };
        const arr = byCategory.get(category);
        if (arr) arr.push(cand);
        else byCategory.set(category, [cand]);
      }
      wideStateAdvance(st);
      sinceCheck += 1;
      if (sinceCheck >= 256) {
        sinceCheck = 0;
        // Bound chunk-local memory: keep a diverse top slice.
        for (const [cat, arr] of byCategory) {
          if (arr.length > 4000) {
            byCategory.set(cat, pruneWideCandidates(arr, 2500, true));
          }
        }
        if (pairs >= PAIR_CAP || Date.now() - startedAt >= budgetMs) break;
      }
    }
    const stage = run.stageMode === "two" ? "a" : "final";
    await mergeWideChunk(ctx, run.id, stage, byCategory);
    const mainDone = st.done;
    await db
      .update(schema.wideRuns)
      .set({
        cursorEntry: st.index,
        combosExecuted: executed,
        combosStageA: run.stageMode === "two" ? executed : run.combosStageA,
        countsJson: JSON.stringify(counts),
        stage: mainDone && run.stageMode === "two" ? "B" : run.stage,
        updatedAt: new Date(),
      })
      .where(eq(schema.wideRuns.id, run.id));
    if (mainDone && run.stageMode !== "two") {
      await finalizeWideRun(ctx, run.id, candles, resolver, settings);
    }
    return;
  }

  if (run.stage === "B") {
    const wctx = buildWideCtx(candles, candles.length, candlesPerDay);
    const all = await db
      .select()
      .from(schema.wideResults)
      .where(eq(schema.wideResults.runId, run.id))
      .orderBy(asc(schema.wideResults.id));
    const candidates = all.filter((r) => r.stage === "a");
    let cursor = run.cursorCandidate;
    let stageB = run.combosStageB;
    const inserts: (typeof schema.wideResults.$inferInsert)[] = [];
    const evaluatedNow: WideCandidate[] = [];
    while (cursor < candidates.length) {
      const row = candidates[cursor];
      if (!row) break;
      const cand = wideRowToCandidate(row);
      const modules = cand.modules as ModuleId[];
      const vote = buildWideVote(resolver, modules, cand.variants, candles.length);
      const { exitSig, atrSeries } = resolveExitInputs(
        resolver,
        { modules, variants: cand.variants },
        cand.exit,
      );
      cand.metrics = runWideSim(
        wctx,
        vote,
        cand.exit,
        exitSig,
        atrSeries,
        feeLev,
        fundLev,
        lev,
      );
      inserts.push(wideCandidateValues(run.id, "final", cand));
      evaluatedNow.push(cand);
      cursor += 1;
      stageB += 1;
      if (
        inserts.length >= 5000 ||
        (inserts.length >= 100 && Date.now() - startedAt >= budgetMs)
      ) {
        break;
      }
    }
    for (let i = 0; i < inserts.length; i += 100) {
      const chunk = inserts.slice(i, i + 100);
      const [head, ...rest] = chunk;
      if (head) {
        await db.batch([
          db.insert(schema.wideResults).values(head),
          ...rest.map((v) => db.insert(schema.wideResults).values(v)),
        ]);
      }
    }
    await db
      .update(schema.wideRuns)
      .set({
        cursorCandidate: cursor,
        combosStageB: stageB,
        updatedAt: new Date(),
      })
      .where(eq(schema.wideRuns.id, run.id));
    if (cursor >= candidates.length) {
      // All survivors re-evaluated: drop the stage-A rows and prune
      // the final categories to their storage rule.
      await db
        .delete(schema.wideResults)
        .where(eq(schema.wideResults.runId, run.id));
      const finalRows = all
        .filter((r) => r.stage === "final")
        .map(wideRowToCandidate);
      const byCat = new Map<number, WideCandidate[]>();
      for (const c of [...finalRows, ...evaluatedNow]) {
        const arr = byCat.get(c.category);
        if (arr) arr.push(c);
        else byCat.set(c.category, [c]);
      }
      const kept: (typeof schema.wideResults.$inferInsert)[] = [];
      for (const [category, arr] of byCat) {
        const pruned =
          category === 1
            ? [...arr].sort((a, b) => b.metrics.apr - a.metrics.apr)
            : pruneWideCandidates(arr, 200, true);
        for (const c of pruned) kept.push(wideCandidateValues(run.id, "final", c));
      }
      for (let i = 0; i < kept.length; i += 100) {
        const chunk = kept.slice(i, i + 100);
        const [head, ...rest] = chunk;
        if (head) {
          await db.batch([
            db.insert(schema.wideResults).values(head),
            ...rest.map((v) => db.insert(schema.wideResults).values(v)),
          ]);
        }
      }
      await finalizeWideRun(ctx, run.id, candles, resolver, settings);
    }
    return;
  }
}

// Calibration (Tahap 0): measure the real engine's throughput on
// ≥2.000 generator pairs sampled from the enumeration start plus the
// size-3 and size-4 blocks, on the FULL window. The measured rate —
// never a model — decides single-stage vs two-stage.
async function calibrateWide(
  candles: Candle[],
  resolver: SignalResolver,
  settings: Settings,
): Promise<{ measuredPairs: number; pairsPerSec: number; projectedHours: number }> {
  const candlesPerDay = TIMEFRAME_META[settings.timeframe].candlesPerDay;
  const wctx = buildWideCtx(candles, candles.length, candlesPerDay);
  const feeLev = (settings.feePct / 100) * settings.leverage;
  const fundLev =
    (settings.fundingPctPerDay / 100 / candlesPerDay) * settings.leverage;
  const offsets = [0, 6450, 199006];
  let pairs = 0;
  const t0 = Date.now();
  for (const offset of offsets) {
    const target = offset === 0 ? 1000 : 500;
    let st = wideStateAt(offset);
    let doneHere = 0;
    while (!st.done && doneHere < target) {
      const entry = wideEntryFromState(st);
      const vote = buildWideVote(
        resolver,
        entry.modules,
        entry.variants,
        candles.length,
      );
      for (const exitCfg of entry.exits) {
        const { exitSig, atrSeries } = resolveExitInputs(resolver, entry, exitCfg);
        runWideSim(wctx, vote, exitCfg, exitSig, atrSeries, feeLev, fundLev, settings.leverage);
        pairs += 1;
        doneHere += 1;
        if (doneHere >= target) break;
      }
      wideStateAdvance(st);
    }
  }
  const elapsedSec = Math.max((Date.now() - t0) / 1000, 0.001);
  const pairsPerSec = pairs / elapsedSec;
  const plan = widePlanCounts();
  const projectedHours = plan.totalPairs / pairsPerSec / 3600;
  return { measuredPairs: pairs, pairsPerSec, projectedHours };
}

const coinEnum = z.enum([
  "SOL",
  "ETH",
  "BTC",
  "DOGE",
  "XRP",
  "PEPE",
  "SUI",
  "NEAR",
  "TRX",
  "XAUUSD",
  "HYPE",
]);

type TradesDescriptor = {
  coin: string;
  timeframe: string;
  settings: unknown;
  fingerprint: unknown;
};

// Resolves the cache identity of one getTrades request from the
// STORED source row (the same rows the replay reads): the
// configuration's stored settings plus the fingerprint of its
// stored candle window. Returns null when the source row does
// not exist — the replay then throws its usual not-found error.
async function tradesCacheDescriptor(
  ctx: Ctx,
  mode: string,
  key: string,
): Promise<TradesDescriptor | null> {
  const db = ctx.db<typeof schema>();
  if (mode === "wide") {
    const rows = await db
      .select()
      .from(schema.wideResults)
      .where(eq(schema.wideResults.stage, "final"));
    const row = rows.find((r) => r.comboKey === key);
    if (!row) return null;
    const runRows = await db
      .select()
      .from(schema.wideRuns)
      .where(eq(schema.wideRuns.id, row.runId));
    const run = runRows[0];
    if (!run) return null;
    const settings = JSON.parse(run.settingsJson) as Settings;
    return {
      coin: settings.coin ?? run.coin,
      timeframe: settings.timeframe ?? run.timeframe,
      settings,
      fingerprint: {
        candleCount: run.candleCount,
        firstDate: run.firstDate,
        lastDate: run.lastDate,
        source: run.source,
      },
    };
  }
  if (mode === "search") {
    const runs = await db
      .select()
      .from(schema.backtestRuns)
      .orderBy(desc(schema.backtestRuns.id))
      .limit(1);
    const run = runs[0];
    if (!run) return null;
    const rows = await db
      .select()
      .from(schema.strategyResults)
      .where(eq(schema.strategyResults.runId, run.id));
    if (!rows.some((r) => r.comboKey === key)) return null;
    const settings = JSON.parse(run.settingsJson) as Settings;
    return {
      coin: settings.coin ?? "SOL",
      timeframe: settings.timeframe ?? "1d",
      settings,
      fingerprint: {
        candleCount: run.candleCount,
        firstDate: run.firstDate,
        lastDate: run.lastDate,
        source: run.source,
      },
    };
  }
  if (mode === "selective") {
    const rows = await db.select().from(schema.selectiveResults);
    const row = rows.find((r) => r.comboKey === key);
    if (!row) return null;
    const settings = JSON.parse(row.settingsJson) as Settings;
    return {
      coin: row.coin,
      timeframe: "1h",
      settings: { ...settings, maxPerDay: row.maxPerDay },
      fingerprint: {
        candleCount: row.candleCount,
        firstDate: row.firstDate,
        lastDate: row.lastDate,
        source: row.source,
        dailySource: row.dailySource,
      },
    };
  }
  const famRows = await db
    .select()
    .from(schema.familyResults)
    .where(eq(schema.familyResults.family, mode));
  const row = famRows.find((r) => r.configKey === key);
  if (!row) return null;
  const settings = JSON.parse(row.settingsJson) as Settings;
  return {
    coin: row.coin,
    timeframe: row.timeframe,
    settings,
    fingerprint: {
      candleCount: row.candleCount,
      firstDate: row.firstDate,
      lastDate: row.lastDate,
      source: row.source,
      fundingSource: row.fundingSource,
    },
  };
}

// The trade-replay engine behind getTrades, unchanged: it
// replays one stored configuration on its original candle
// window with trade recording on. getTrades wraps it with the
// hasil-tersimpan store (first replay is stored; repeats are
// served). Demo reads through the same action, so it receives
// the identical stored response — the replay is deterministic,
// so the stored list is bit-identical to a fresh replay.
async function computeTradesReplay(
  ctx: Ctx,
  args: {
    mode: "search" | "selective" | "grid" | "basis" | "wide";
    key: string;
  },
): Promise<TradesResponse> {
  const db = ctx.db<typeof schema>();
  const fetchCsv: FetchCsv = async (url) => {
    const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
      url,
    });
    return res.csv;
  };

  if (args.mode === "wide") {
    const rows = await db
      .select()
      .from(schema.wideResults)
      .where(eq(schema.wideResults.stage, "final"));
    const row = rows.find((r) => r.comboKey === args.key);
    if (!row) {
      throw new Error(
        "Konfigurasi ini tidak ditemukan di hasil pencarian luas tersimpan.",
      );
    }
    const wideRunRows = await db
      .select()
      .from(schema.wideRuns)
      .where(eq(schema.wideRuns.id, row.runId));
    const wideRun = wideRunRows[0];
    if (!wideRun) {
      throw new Error(
        "Run pencarian luas asal konfigurasi ini tidak ditemukan.",
      );
    }
    const storedSettings = JSON.parse(wideRun.settingsJson) as Settings;
    const settings: Settings = {
      ...storedSettings,
      timeframe: storedSettings.timeframe ?? "1d",
      coin: storedSettings.coin ?? "SOL",
    };
    const coin = coinOf(settings.coin);
    const tf = settings.timeframe as Timeframe;
    const { candles: fresh } = await fetchCandles(tf, fetchCsv, coin);
    const candles = replayWindow(
      fresh,
      wideRun.firstDate,
      wideRun.lastDate,
      wideRun.candleCount,
    );
    if (candles.length < 100) {
      throw new Error(
        "Data candle untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.",
      );
    }
    const resolver = makeSignalResolver(candles);
    const cx = buildCandleCtx(candles);
    const modules = JSON.parse(row.modulesJson) as ModuleId[];
    const variants = JSON.parse(row.variantsJson) as Record<string, string>;
    const entry = makeEntry(modules, variants);
    const vote = buildWideVote(resolver, modules, variants, candles.length);
    const exitCfg = exitConfigOf(parseExitJson(row.exitJson));
    const { exitSig, atrSeries } = resolveExitInputs(
      resolver,
      entry,
      exitCfg,
    );
    const m = runCombo(
      cx,
      vote,
      exitCfg,
      exitSig,
      settings,
      false,
      candles,
      true,
      atrSeries,
    );
    return tradesResponseOf(
      args.mode,
      args.key,
      coin.id,
      tf,
      m.tradeList,
      row.trades,
      row.winRate,
    );
  }

  if (args.mode === "search") {
    const runs = await db
      .select()
      .from(schema.backtestRuns)
      .orderBy(desc(schema.backtestRuns.id))
      .limit(1);
    const run = runs[0];
    if (!run) {
      throw new Error(
        "Belum ada hasil pencarian tersimpan — jalankan mode Pencarian dulu.",
      );
    }
    const rows = await db
      .select()
      .from(schema.strategyResults)
      .where(eq(schema.strategyResults.runId, run.id));
    const row = rows.find((r) => r.comboKey === args.key);
    if (!row) {
      throw new Error(
        "Konfigurasi ini tidak ditemukan di snapshot pencarian tersimpan.",
      );
    }
    const storedSettings = JSON.parse(run.settingsJson) as Settings;
    const settings: Settings = {
      ...storedSettings,
      timeframe: storedSettings.timeframe ?? "1d",
      coin: storedSettings.coin ?? "SOL",
    };
    const coin = coinOf(settings.coin);
    const tf = settings.timeframe as Timeframe;
    const { candles: fresh } = await fetchCandles(tf, fetchCsv, coin);
    const candles = replayWindow(
      fresh,
      run.firstDate,
      run.lastDate,
      run.candleCount,
    );
    if (candles.length < 100) {
      throw new Error(
        "Data candle untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.",
      );
    }
    const variantSignals = memoVariantSignals(coin.id, tf, candles);
    const cx = buildCandleCtx(candles);
    const ev = makeEvaluator(cx, variantSignals, candles, settings);
    const entry = makeEntry(
      JSON.parse(row.modulesJson) as ModuleId[],
      JSON.parse(row.variantsJson) as Record<string, string>,
    );
    const exitCfg = exitConfigOf(parseExitJson(row.exitJson));
    const exitSig =
      exitCfg.mode === "indicator" && exitCfg.indicator
        ? ev.sigOf(exitCfg.indicator, "std")
        : null;
    const m = runCombo(
      cx,
      ev.voteOf(entry),
      exitCfg,
      exitSig,
      settings,
      false,
      candles,
      true,
    );
    return tradesResponseOf(
      args.mode,
      args.key,
      coin.id,
      tf,
      m.tradeList,
      row.trades,
      row.winRate,
    );
  }

  if (args.mode === "selective") {
    const rows = await db
      .select()
      .from(schema.selectiveResults)
      .orderBy(asc(schema.selectiveResults.id));
    const row = rows.find((r) => r.comboKey === args.key);
    if (!row) {
      throw new Error(
        "Konfigurasi ini tidak ditemukan di snapshot mode selektif tersimpan.",
      );
    }
    const settings = JSON.parse(row.settingsJson) as Settings;
    const coin = coinOf(row.coin);
    const hourly = await fetchCandles("1h", fetchCsv, coin);
    const candles = replayWindow(
      hourly.candles,
      row.firstDate,
      row.lastDate,
      row.candleCount,
    );
    if (candles.length < 100) {
      throw new Error(
        "Data candle 1 jam untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.",
      );
    }
    const daily = await fetchCandles("1d", fetchCsv, coin);
    const dailyCandles = daily.candles.filter(
      (c) => isoDayOf(c.t) <= row.lastDate,
    );
    const gate = buildDailyGate(dailyCandles, candles);
    const variantSignals = memoVariantSignals(coin.id, "1h", candles);
    const cx = buildCandleCtx(candles);
    const sigOf = (mod: ModuleId, variant: string): Int8Array => {
      const s = variantSignals.get(`${mod}:${variant}`);
      if (!s) throw new Error(`Sinyal hilang: ${mod}:${variant}`);
      return s;
    };
    const entry = makeEntry(
      JSON.parse(row.modulesJson) as ModuleId[],
      JSON.parse(row.variantsJson) as Record<string, string>,
    );
    const sigs = entry.modules.map((m) =>
      sigOf(m, entry.variants[m] ?? "std"),
    );
    const vote = new Int8Array(cx.n);
    for (let i = 0; i < cx.n; i++) {
      let sum = 0;
      for (const sg of sigs) sum += sg[i] ?? 0;
      vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
    }
    const exitCfg = exitConfigOf(parseExitJson(row.exitJson));
    const exitSig =
      exitCfg.mode === "indicator" && exitCfg.indicator
        ? sigOf(exitCfg.indicator, "std")
        : null;
    const m = runComboSelective(
      cx,
      vote,
      exitCfg,
      exitSig,
      settings,
      false,
      candles,
      gate,
      row.maxPerDay,
      true,
    );
    return tradesResponseOf(
      args.mode,
      args.key,
      coin.id,
      "1h",
      m.tradeList,
      row.trades,
      row.winRate,
    );
  }

  // Grid / basis families share the family_results table.
  const famRows = await db
    .select()
    .from(schema.familyResults)
    .where(eq(schema.familyResults.family, args.mode));
  const row = famRows.find((r) => r.configKey === args.key);
  if (!row) {
    throw new Error(
      "Konfigurasi ini tidak ditemukan di snapshot grid & basis tersimpan.",
    );
  }
  const settings = JSON.parse(row.settingsJson) as Settings;
  const coin = coinOf(row.coin);
  const tf = row.timeframe as Timeframe;
  const { candles: fresh } = await fetchCandles(tf, fetchCsv, coin);

  if (args.mode === "grid") {
    const cfg = GRID_CATALOG.find((c) => c.key === args.key);
    if (!cfg) {
      throw new Error("Konfigurasi grid ini tidak dikenal.");
    }
    const candles = replayWindow(
      fresh,
      row.firstDate,
      row.lastDate,
      row.candleCount,
    );
    if (candles.length < 100) {
      throw new Error(
        "Data candle untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.",
      );
    }
    const cx = buildCandleCtx(candles);
    const m = runGrid(cx, candles, cfg, settings, false, true);
    return tradesResponseOf(
      args.mode,
      args.key,
      coin.id,
      tf,
      m.tradeList,
      row.trades,
      row.winRate,
    );
  }

  const cfg = BASIS_CATALOG.find((c) => c.key === args.key);
  if (!cfg) {
    throw new Error("Konfigurasi basis ini tidak dikenal.");
  }
  const funding = await fetchFundingRates(fetchCsv, coin);
  if (funding.length < 200) {
    throw new Error(
      "Arsip funding untuk aset ini tidak cukup untuk memainkan ulang konfigurasi basis.",
    );
  }
  const firstFundingT = funding[0]?.t ?? 0;
  const candleMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
  const subAll = fresh.filter((c) => c.t >= firstFundingT - candleMs);
  const sub = replayWindow(
    subAll,
    row.firstDate,
    row.lastDate,
    row.candleCount,
  );
  if (sub.length < 100) {
    throw new Error(
      "Jendela funding untuk memainkan ulang konfigurasi ini tidak cukup. Coba lagi sebentar.",
    );
  }
  const subCx = buildCandleCtx(sub);
  const m = runBasis(subCx, sub, funding, cfg, settings, false, true);
  return tradesResponseOf(
    args.mode,
    args.key,
    coin.id,
    tf,
    m.tradeList,
    row.trades,
    row.winRate,
  );
}

export const Actions = {
  getLatest: defineAction({
    description:
      "Returns the most recent strategy-search snapshot: run metadata, search stage counts, benchmark, equity curves, the best configurations' metrics (entry variants + exit rule), the latest cross-asset validation result when one has been run, the latest alternative-family (grid + funding/basis) results when run, the latest combined-portfolio test (basis + grid + trend legs blended under four allocation presets) when run, and the latest selective-mode result (daily regime gate + per-day entry cap) when run. Also returns cache statistics for the persistent backtest-result store (hasil tersimpan: total stored results per mode); on plain reads cache.served is null — run* responses fill it with whether that run's result came from the store, its original compute time, and the data it covers.",
    request: z.object({
      coin: coinEnum.optional(),
      timeframe: z.enum(["15m", "1h", "1d"]).optional(),
    }),
    response: snapshotShape,
    async handler(ctx, args): Promise<Snapshot> {
      return loadSnapshot(ctx, args.coin, args.timeframe);
    },
  }),

  getTop3: defineAction({
    description:
      "Returns the permanently stored Top 3 configurations per (asset, timeframe) for both standard Pencarian (from backtest_cache) and Pencarian Luas (from wide_runs + wide_results), automatically reflecting the latest run for each combination.",
    request: z.object({}),
    response: z.object({
      groups: z.array(
        z.object({
          source: z.enum(["search", "wide"]),
          coin: coinEnum,
          timeframe: z.enum(["15m", "1h", "1d"]),
          computedAt: z.string(),
          firstDate: z.string(),
          lastDate: z.string(),
          benchmarkCurve: z.array(z.object({ t: z.number(), v: z.number() })),
          items: z.array(
            z.object({
              comboKey: z.string(),
              modules: z.array(z.string()),
              variants: z.record(z.string(), z.string()),
              exit: exitShape,
              totalReturn: z.number(),
              apr: z.number(),
              ret2023: z.number(),
              ret2024: z.number(),
              ret2025: z.number(),
              ret2026: z.number(),
              maxDrawdown: z.number(),
              winRate: z.number(),
              trades: z.number(),
              sharpe: z.number(),
              finalEquity: z.number(),
            }),
          ),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      type GroupOut = {
        source: "search" | "wide";
        coin: CoinId;
        timeframe: Timeframe;
        computedAt: string;
        firstDate: string;
        lastDate: string;
        benchmarkCurve: { t: number; v: number }[];
        items: Array<{
          comboKey: string;
          modules: string[];
          variants: Record<string, string>;
          exit: z.infer<typeof exitShape>;
          totalReturn: number;
          apr: number;
          ret2023: number;
          ret2024: number;
          ret2025: number;
          ret2026: number;
          maxDrawdown: number;
          winRate: number;
          trades: number;
          sharpe: number;
          finalEquity: number;
        }>;
      };
      const groups: GroupOut[] = [];

      // 1. Pencarian biasa: satu entri terbaru per (coin, timeframe) dari backtest_cache
      const searchRows = await db
        .select()
        .from(schema.backtestCache)
        .where(
          and(
            eq(schema.backtestCache.mode, "search"),
            isNull(schema.backtestCache.configKey),
          ),
        )
        .orderBy(desc(schema.backtestCache.computedAt));
      const seenSearch = new Set<string>();
      for (const r of searchRows) {
        const key = `${r.coin}:${r.timeframe}`;
        if (seenSearch.has(key)) continue;
        seenSearch.add(key);
        try {
          const payload = JSON.parse(r.resultJson) as SearchCachePayload;
          const top3 = [...(payload.results ?? [])]
            .sort((a, b) => b.apr - a.apr)
            .slice(0, 3)
            .map((x) => ({
              comboKey: x.comboKey,
              modules: JSON.parse(x.modulesJson) as string[],
              variants: JSON.parse(x.variantsJson) as Record<string, string>,
              exit: parseExitJson(x.exitJson),
              totalReturn: x.totalReturn,
              apr: x.apr,
              ret2023: x.ret2023,
              ret2024: x.ret2024,
              ret2025: x.ret2025,
              ret2026: x.ret2026,
              maxDrawdown: x.maxDrawdown,
              winRate: x.winRate,
              trades: x.trades,
              sharpe: x.sharpe,
              finalEquity: x.finalEquity,
            }));
          if (top3.length > 0) {
            groups.push({
              source: "search",
              coin: r.coin as CoinId,
              timeframe: r.timeframe as Timeframe,
              computedAt: r.computedAt.toISOString(),
              firstDate: payload.run.firstDate,
              lastDate: payload.run.lastDate,
              benchmarkCurve: JSON.parse(payload.run.benchmarkCurveJson) as {
                t: number;
                v: number;
              }[],
              items: top3,
            });
          }
        } catch {
          // Abaikan entri rusak
        }
      }

      // 2. Pencarian Luas: satu run selesai terbaru per (coin, timeframe)
      const wRuns = await db
        .select()
        .from(schema.wideRuns)
        .where(eq(schema.wideRuns.status, "done"))
        .orderBy(desc(schema.wideRuns.id));
      const seenWide = new Set<string>();
      for (const wr of wRuns) {
        const key = `${wr.coin}:${wr.timeframe}`;
        if (seenWide.has(key)) continue;
        seenWide.add(key);
        const wRows = await db
          .select()
          .from(schema.wideResults)
          .where(
            and(
              eq(schema.wideResults.runId, wr.id),
              eq(schema.wideResults.stage, "final"),
            ),
          )
          .orderBy(desc(schema.wideResults.apr))
          .limit(3);
        if (wRows.length > 0) {
          groups.push({
            source: "wide",
            coin: wr.coin as CoinId,
            timeframe: wr.timeframe as Timeframe,
            computedAt: (wr.updatedAt ?? wr.createdAt).toISOString(),
            firstDate: wr.firstDate,
            lastDate: wr.lastDate,
            benchmarkCurve: JSON.parse(wr.benchmarkCurveJson) as {
              t: number;
              v: number;
            }[],
            items: wRows.map((x) => ({
              comboKey: x.comboKey,
              modules: JSON.parse(x.modulesJson) as string[],
              variants: JSON.parse(x.variantsJson) as Record<string, string>,
              exit: parseExitJson(x.exitJson),
              totalReturn: x.totalReturn,
              apr: x.apr,
              ret2023: x.ret2023,
              ret2024: x.ret2024,
              ret2025: x.ret2025,
              ret2026: x.ret2026,
              maxDrawdown: x.maxDrawdown,
              winRate: x.winRate,
              trades: x.trades,
              sharpe: x.sharpe,
              finalEquity: x.finalEquity,
            })),
          });
        }
      }

      return { groups };
    },
  }),

  runBacktest: defineAction({
    description:
      "Fetches fresh candles for the chosen asset (SOL, ETH, BTC, DOGE, XRP, PEPE, SUI, NEAR, TRX, XAUUSD — spot gold via tokenized-gold PAXGUSDT archives, Coinbase PAXG-USD tail, and Yahoo GC=F daily fallback; TRX has no Coinbase listing, so it is served archive-first from Binance Vision with a Yahoo TRX-USD fallback; HYPE launched only in December 2024, so its daily candles come from Hyperliquid's own API (full history since launch) and its 15m/1h candles from KuCoin spot HYPE-USDT, listed 2024-12-07, with a Coinbase HYPE-USD tail and Hyperliquid/Binance-Vision fallbacks; Yahoo has no HYPE ticker) and timeframe (15m scalping, 1h intraday, 1d swing — covering 2023→today, or May 2023→today for PEPE/SUI which listed then, or December 2024→today for HYPE on every timeframe; intraday history from the Binance Vision archive plus a Coinbase tail where the asset is listed there) and runs the staged exhaustive search with identical scope on every timeframe: all indicator subsets, per-indicator parameter variants, and timeframe-appropriate indicator/percent exit rules; stores and returns the new snapshot. Hasil tersimpan: the result is registered under a deterministic key (engine version + asset/timeframe + cost settings + the fetched candles' fingerprint); repeating the identical request on identical data serves the stored snapshot without re-running the search (cache.served.fromCache), while new candles change the fingerprint and trigger a real recompute.",
    request: z.object({
      feePct: z.number().min(0).max(1).default(0.05),
      fundingPctPerDay: z.number().min(0).max(0.5).default(0.02),
      leverage: z.number().int().min(1).max(10).default(1),
      timeframe: z.enum(["15m", "1h", "1d"]).default("15m"),
      coin: coinEnum.default("SOL"),
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<Snapshot> {
      const coin = coinOf(args.coin);
      const costs: SearchArgs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
      };
      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const { candles, source } = await fetchCandles(
        args.timeframe,
        fetchCsv,
        coin,
      );
      if (candles.length < 300) {
        throw new Error(
          "Data candle tidak cukup untuk backtest pada timeframe ini. Coba lagi sebentar.",
        );
      }
      const fp = fingerprintOf(candles, source);
      const headerKey = cacheKeyFor({
        mode: "search",
        coin: coin.id,
        timeframe: args.timeframe,
        config: null,
        settings: costs,
        fingerprint: fp,
      });
      const hit = await cacheLookup<SearchCachePayload>(ctx, headerKey);
      if (hit) {
        await restoreSearchSnapshot(ctx, hit.result);
        const snap = await loadSnapshot(ctx);
        snap.cache.served = {
          mode: "search",
          fromCache: true,
          computedAt: hit.computedAt.toISOString(),
          candleCount: fp.candleCount,
          lastDate: new Date(fp.lastCandleT).toISOString().slice(0, 10),
        };
        ctx.invalidateQueries();
        return snap;
      }
      await executeSearch(ctx, coin, args.timeframe, costs, {
        candles,
        source,
      });
      // Register the fresh result: one header row (the whole stored
      // snapshot, restorable verbatim) plus one row per stored
      // configuration (metrics only, no curves).
      const db = ctx.db<typeof schema>();
      const runs = await db
        .select()
        .from(schema.backtestRuns)
        .orderBy(desc(schema.backtestRuns.id))
        .limit(1);
      const runRow = runs[0];
      if (runRow) {
        const resultRows = await db
          .select()
          .from(schema.strategyResults)
          .where(eq(schema.strategyResults.runId, runRow.id));
        const payload: SearchCachePayload = {
          run: {
            runAt: runRow.runAt.toISOString(),
            source: runRow.source,
            candleCount: runRow.candleCount,
            firstDate: runRow.firstDate,
            lastDate: runRow.lastDate,
            combosTested: runRow.combosTested,
            settingsJson: runRow.settingsJson,
            searchJson: runRow.searchJson,
            benchmarkJson: runRow.benchmarkJson,
            winnerCurveJson: runRow.winnerCurveJson,
            benchmarkCurveJson: runRow.benchmarkCurveJson,
          },
          results: resultRows.map((r) => ({
            comboKey: r.comboKey,
            modulesJson: r.modulesJson,
            variantsJson: r.variantsJson,
            exitKey: r.exitKey,
            exitJson: r.exitJson,
            moduleCount: r.moduleCount,
            totalReturn: r.totalReturn,
            apr: r.apr,
            ret2023: r.ret2023,
            ret2024: r.ret2024,
            ret2025: r.ret2025,
            ret2026: r.ret2026,
            maxDrawdown: r.maxDrawdown,
            winRate: r.winRate,
            trades: r.trades,
            sharpe: r.sharpe,
            finalEquity: r.finalEquity,
          })),
        };
        await cacheStore(ctx, {
          key: headerKey,
          mode: "search",
          coin: coin.id,
          timeframe: args.timeframe,
          configKey: null,
          config: null,
          settings: costs,
          fingerprint: fp,
          result: payload,
          computedAt: runRow.runAt,
        });
        for (const r of resultRows) {
          const cfg = {
            comboKey: r.comboKey,
            modules: JSON.parse(r.modulesJson) as string[],
            variants: JSON.parse(r.variantsJson) as Record<string, string>,
            exit: parseExitJson(r.exitJson),
          };
          await cacheStore(
            ctx,
            {
              key: cacheKeyFor({
                mode: "search",
                coin: coin.id,
                timeframe: args.timeframe,
                config: cfg,
                settings: costs,
                fingerprint: fp,
              }),
              mode: "search",
              coin: coin.id,
              timeframe: args.timeframe,
              configKey: r.comboKey,
              config: cfg,
              settings: costs,
              fingerprint: fp,
              result: {
                ...cfg,
                moduleCount: r.moduleCount,
                totalReturn: r.totalReturn,
                apr: r.apr,
                ret2023: r.ret2023,
                ret2024: r.ret2024,
                ret2025: r.ret2025,
                ret2026: r.ret2026,
                maxDrawdown: r.maxDrawdown,
                winRate: r.winRate,
                trades: r.trades,
                sharpe: r.sharpe,
                finalEquity: r.finalEquity,
              },
              computedAt: runRow.runAt,
            },
            { prune: false },
          );
        }
        await pruneCacheGroup(ctx, "search", coin.id, args.timeframe);
      }
      const snap = await loadSnapshot(ctx);
      snap.cache.served = {
        mode: "search",
        fromCache: false,
        computedAt: new Date().toISOString(),
        candleCount: fp.candleCount,
        lastDate: new Date(fp.lastCandleT).toISOString().slice(0, 10),
      };
      ctx.invalidateQueries();
      return snap;
    },
  }),

  runCrossValidation: defineAction({
    description:
      "Cross-asset validation: takes ONE configuration from the current search snapshot (the APR winner by default, or the stored configuration named by comboKey) and replays it exactly as-is — same indicator modules, parameter variants, and exit rule — on fresh candles of every asset in the catalog at the snapshot's timeframe, with the given fee/funding/leverage. Each asset is marked pass/fail: total return positive, per-year return positive in at least 3 of the years that asset actually has data for, and total return beating that asset's own Buy & Hold. Optionally, sourceCoin/sourceTimeframe first (re)run the staged search for that asset/timeframe so its winner becomes the configuration under test. Stores the per-asset rows and returns the full snapshot including the validation. Hasil tersimpan: each asset's replay is cached per (configuration, target asset, cost settings, that asset's candle fingerprint) — a repeat validation serves the assets already computed and only evaluates the rest. Historical backtest only — no paper or live trading.",
    request: z.object({
      comboKey: z.string().max(300).optional(),
      sourceCoin: coinEnum.optional(),
      sourceTimeframe: z.enum(["15m", "1h", "1d"]).optional(),
      feePct: z.number().min(0).max(1).default(0.05),
      fundingPctPerDay: z.number().min(0).max(0.5).default(0.02),
      leverage: z.number().int().min(1).max(10).default(1),
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<Snapshot> {
      const costs: SearchArgs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
      };
      let snap = await loadSnapshot(ctx);
      const curCoin = snap.run?.settings.coin ?? "SOL";
      const curTf = snap.run?.settings.timeframe ?? "1d";
      const needSearch =
        !snap.run ||
        (args.sourceCoin !== undefined && args.sourceCoin !== curCoin) ||
        (args.sourceTimeframe !== undefined &&
          args.sourceTimeframe !== curTf);
      if (needSearch) {
        const coin = args.sourceCoin
          ? coinOf(args.sourceCoin)
          : coinOf(curCoin);
        const tf = (args.sourceTimeframe ?? curTf) as Timeframe;
        await executeSearch(ctx, coin, tf, costs);
        snap = await loadSnapshot(ctx);
      }
      if (!snap.run || snap.results.length === 0) {
        throw new Error(
          "Belum ada hasil pencarian untuk divalidasi. Jalankan pencarian dulu.",
        );
      }
      const tf = (snap.run.settings.timeframe ?? "1d") as Timeframe;
      const sourceCoin = coinOf(snap.run.settings.coin);
      const picked =
        (args.comboKey
          ? snap.results.find((r) => r.comboKey === args.comboKey)
          : undefined) ??
        [...snap.results].sort((a, b) => b.apr - a.apr)[0];
      if (!picked) {
        throw new Error("Konfigurasi yang akan diuji tidak ditemukan.");
      }
      const entry = makeEntry(
        picked.modules as ModuleId[],
        picked.variants,
      );
      const exitCfg: ExitConfig = {
        key: picked.exit.key,
        mode: picked.exit.mode as ExitConfig["mode"],
        indicator: (picked.exit.indicator as ModuleId | null) ?? null,
        tpPct: picked.exit.tpPct,
        slPct: picked.exit.slPct,
        label: picked.exit.label,
        short: picked.exit.short,
      };
      const settings: Settings = { ...costs, timeframe: tf, coin: sourceCoin.id };
      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const runAt = new Date();
      // Per-asset result cache: an asset whose exact replay (same
      // configuration, same cost settings, same candle fingerprint)
      // was already computed is served from the store; only the
      // assets that miss are evaluated.
      const hitMeta = new Map<string, Date>();
      const crossConfig = {
        modules: picked.modules,
        variants: picked.variants,
        exit: picked.exit,
      };

      type CrossRowOut = z.infer<typeof crossRowShape>;
      const evalCoin = async (target: CoinDef): Promise<CrossRowOut> => {
        const blank: CrossRowOut = {
          coin: target.id,
          source: "",
          candleCount: 0,
          firstDate: "",
          lastDate: "",
          totalReturn: 0,
          apr: 0,
          ret2023: 0,
          ret2024: 0,
          ret2025: 0,
          ret2026: 0,
          maxDrawdown: 0,
          winRate: 0,
          trades: 0,
          sharpe: 0,
          finalEquity: 0,
          benchmarkTotal: 0,
          yearsPositive: 0,
          yearsWithData: 0,
          yearsList: [],
          passed: false,
          error: null,
        };
        try {
          const { candles, source } = await fetchCandles(
            tf,
            fetchCsv,
            target,
          );
          if (candles.length < 300) {
            throw new Error(
              "Data candle tidak cukup untuk aset ini pada timeframe ini.",
            );
          }
          const fp = fingerprintOf(candles, source);
          const assetKey = cacheKeyFor({
            mode: "crossvalidation",
            coin: target.id,
            timeframe: tf,
            config: crossConfig,
            settings: costs,
            extra: { sourceCoin: sourceCoin.id, sourceTimeframe: tf },
            fingerprint: fp,
          });
          const hitRow = await cacheLookup<CrossRowOut>(ctx, assetKey);
          if (hitRow) {
            hitMeta.set(target.id, hitRow.computedAt);
            return hitRow.result;
          }
          const variantSignals = memoVariantSignals(target.id, tf, candles);
          const cx = buildCandleCtx(candles);
          const ev = makeEvaluator(cx, variantSignals, candles, settings);
          const m = ev.evalEntry(entry, exitCfg);
          const bench = runBenchmark(candles);
          const yearSet = new Set<number>();
          for (const y of cx.yearOf) {
            if (y >= 2023 && y <= 2026) yearSet.add(y);
          }
          const yearsList = [...yearSet].sort((a, b) => a - b);
          const rets: Record<number, number> = {
            2023: m.ret2023,
            2024: m.ret2024,
            2025: m.ret2025,
            2026: m.ret2026,
          };
          const yearsPositive = yearsList.filter(
            (y) => (rets[y] ?? 0) > 0,
          ).length;
          const passed =
            m.totalReturn > 0 &&
            yearsPositive >= Math.min(3, yearsList.length) &&
            m.totalReturn > bench.totalReturn;
          const out: CrossRowOut = {
            coin: target.id,
            source,
            candleCount: candles.length,
            firstDate: new Date(candles[0]?.t ?? target.startMs)
              .toISOString()
              .slice(0, 10),
            lastDate: new Date(candles[candles.length - 1]?.t ?? Date.now())
              .toISOString()
              .slice(0, 10),
            totalReturn: m.totalReturn,
            apr: m.apr,
            ret2023: m.ret2023,
            ret2024: m.ret2024,
            ret2025: m.ret2025,
            ret2026: m.ret2026,
            maxDrawdown: m.maxDrawdown,
            winRate: m.winRate,
            trades: m.trades,
            sharpe: m.sharpe,
            finalEquity: m.finalEquity,
            benchmarkTotal: bench.totalReturn,
            yearsPositive,
            yearsWithData: yearsList.length,
            yearsList,
            passed,
            error: null,
          };
          await cacheStore(ctx, {
            key: assetKey,
            mode: "crossvalidation",
            coin: target.id,
            timeframe: tf,
            configKey: null,
            config: crossConfig,
            settings: costs,
            fingerprint: fp,
            result: out,
            computedAt: new Date(),
          });
          return out;
        } catch (e) {
          return {
            ...blank,
            error:
              e instanceof Error
                ? e.message
                : "Data aset ini gagal diambil.",
          };
        }
      };

      const rows = await mapPool(
        COIN_IDS.map((id) => COINS[id]),
        3,
        evalCoin,
      );

      const db = ctx.db<typeof schema>();
      await db.delete(schema.crossValidationResults);
      const statements: BatchItem<"sqlite">[] = rows.map((r) =>
        db.insert(schema.crossValidationResults).values({
          runAt: hitMeta.get(r.coin) ?? runAt,
          sourceCoin: sourceCoin.id,
          timeframe: tf,
          modulesJson: JSON.stringify(picked.modules),
          variantsJson: JSON.stringify(picked.variants),
          exitJson: JSON.stringify(picked.exit),
          settingsJson: JSON.stringify(settings),
          coin: r.coin,
          source: r.source,
          candleCount: r.candleCount,
          firstDate: r.firstDate,
          lastDate: r.lastDate,
          totalReturn: r.totalReturn,
          apr: r.apr,
          ret2023: r.ret2023,
          ret2024: r.ret2024,
          ret2025: r.ret2025,
          ret2026: r.ret2026,
          maxDrawdown: r.maxDrawdown,
          winRate: r.winRate,
          trades: r.trades,
          sharpe: r.sharpe,
          finalEquity: r.finalEquity,
          benchmarkTotal: r.benchmarkTotal,
          yearsPositive: r.yearsPositive,
          yearsWithData: r.yearsWithData,
          yearsListJson: JSON.stringify(r.yearsList),
          passed: r.passed ? 1 : 0,
          error: r.error,
        }),
      );
      const [head, ...rest] = statements;
      if (head) await db.batch([head, ...rest]);

      snap = await loadSnapshot(ctx);
      const hitDates = rows
        .map((r) => hitMeta.get(r.coin))
        .filter((d): d is Date => d !== undefined);
      const sourceRow = rows.find((r) => r.coin === sourceCoin.id);
      snap.cache.served = {
        mode: "crossvalidation",
        fromCache: rows.length > 0 && hitDates.length === rows.length,
        computedAt:
          hitDates.length > 0
            ? new Date(
                Math.min(...hitDates.map((d) => d.getTime())),
              ).toISOString()
            : new Date().toISOString(),
        candleCount: sourceRow?.candleCount ?? 0,
        lastDate: sourceRow?.lastDate ?? "",
      };
      ctx.invalidateQueries();
      return snap;
    },
  }),

  runFamilies: defineAction({
    description:
      "Alternative strategy families (non-directional, unlike the indicator search): backtests the full grid-trading catalog (12 geometric long-grid configurations: spacing × range) and the full funding/basis catalog (12 cash-and-carry configurations: trailing-24h average funding threshold × max hold) for the chosen asset and timeframe on the same candle data and cost settings as the main search. The basis family settles REAL funding from the Binance Vision futures funding-rate archive (8-hourly) against a delta-neutral short-perp + spot-long model; it is evaluated only over the window the funding archive actually covers for that asset (e.g. HYPEUSDT funding starts May 2025, PAXGUSDT March 2026) and is reported as an explicit error when that coverage is missing or too short. Stores the per-configuration rows and returns the full snapshot including the families. Hasil tersimpan: the whole result is registered under a deterministic key (engine version + asset/timeframe + cost settings + candle AND funding-series fingerprints); an identical repeat on identical data serves the stored rows without re-running either family. Historical backtest only — no paper or live trading.",
    request: z.object({
      coin: coinEnum.default("SOL"),
      timeframe: z.enum(["15m", "1h", "1d"]).default("1d"),
      feePct: z.number().min(0).max(1).default(0.05),
      fundingPctPerDay: z.number().min(0).max(0.5).default(0.02),
      leverage: z.number().int().min(1).max(10).default(1),
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<Snapshot> {
      const coin = coinOf(args.coin);
      const tf = args.timeframe;
      const settings: Settings = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
        timeframe: tf,
        coin: coin.id,
      };
      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const { candles, source } = await fetchCandles(tf, fetchCsv, coin);
      if (candles.length < 300) {
        throw new Error(
          "Data candle tidak cukup untuk backtest pada timeframe ini. Coba lagi sebentar.",
        );
      }
      const benchmark = runBenchmark(candles);
      const cx = buildCandleCtx(candles);
      const runAt = new Date();
      const isoDate = (t: number) => new Date(t).toISOString().slice(0, 10);
      const fullFirst = isoDate(candles[0]?.t ?? coin.startMs);
      const fullLast = isoDate(candles[candles.length - 1]?.t ?? Date.now());

      // The funding series is fetched up front (the basis block
      // below consumes it) because it is part of this request's data
      // fingerprint: the cached result is only valid for the exact
      // candle series AND the exact funding coverage it was computed
      // on. A fetch failure is not thrown here — the basis block
      // turns it into its stored basisError, exactly as before.
      let funding: Awaited<ReturnType<typeof fetchFundingRates>> = [];
      let fundingFetchError: string | null = null;
      try {
        funding = await fetchFundingRates(fetchCsv, coin);
      } catch (e) {
        fundingFetchError =
          e instanceof Error
            ? e.message
            : "Data funding untuk aset ini gagal diambil.";
      }
      const fundingSourceStr =
        funding.length > 0
          ? `Arsip funding rate Binance Futures · ${coin.binanceSymbol} per 8 jam ` +
            `(${isoDate(funding[0]?.t ?? 0)} — ${isoDate(funding[funding.length - 1]?.t ?? Date.now())})`
          : "";
      const costs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
      };
      const fp: DataFingerprint = {
        ...fingerprintOf(candles, source),
        funding: funding.length > 0 ? { source: fundingSourceStr } : null,
      };
      const headerKey = cacheKeyFor({
        mode: "families",
        coin: coin.id,
        timeframe: tf,
        config: null,
        settings: costs,
        fingerprint: fp,
      });
      const cacheHit = await cacheLookup<RowsCachePayload>(ctx, headerKey);
      if (cacheHit) {
        await restoreFamilyRows(ctx, cacheHit.result);
        const snap = await loadSnapshot(ctx);
        snap.cache.served = {
          mode: "families",
          fromCache: true,
          computedAt: cacheHit.computedAt.toISOString(),
          candleCount: fp.candleCount,
          lastDate: fullLast,
        };
        ctx.invalidateQueries();
        return snap;
      }

      type FamRow = {
        family: string;
        configKey: string;
        label: string;
        short: string;
        params: Record<string, number | string>;
        stats: Record<string, number>;
        m: FamilyMetrics;
        rowSource: string;
        rowFundingSource: string;
        rowCandleCount: number;
        rowFirstDate: string;
        rowLastDate: string;
        rowBenchmarkTotal: number;
        winnerCurveJson: string;
        benchmarkCurveJson: string;
      };
      const rows: FamRow[] = [];

      // ---- Grid family (candles only — every asset qualifies).
      {
        const evaluated = GRID_CATALOG.map((cfg) => ({
          cfg,
          m: runGrid(cx, candles, cfg, settings, false),
        }));
        const winner = [...evaluated].sort((a, b) => b.m.apr - a.m.apr)[0];
        if (winner) {
          const winnerFull = runGrid(cx, candles, winner.cfg, settings, true);
          for (const { cfg, m } of evaluated) {
            const isWinner = cfg.key === winner.cfg.key;
            rows.push({
              family: "grid",
              configKey: cfg.key,
              label: cfg.label,
              short: cfg.short,
              params: {
                spacingPct: cfg.spacingPct,
                rangePct: cfg.rangePct,
                maxLots: cfg.maxLots,
              },
              stats: isWinner ? winnerFull.stats : m.stats,
              m: isWinner ? winnerFull : m,
              rowSource: source,
              rowFundingSource: "",
              rowCandleCount: candles.length,
              rowFirstDate: fullFirst,
              rowLastDate: fullLast,
              rowBenchmarkTotal: benchmark.totalReturn,
              winnerCurveJson: isWinner
                ? JSON.stringify(winnerFull.curve)
                : "",
              benchmarkCurveJson: isWinner
                ? JSON.stringify(benchmark.curve)
                : "",
            });
          }
        }
      }

      // ---- Basis family (real funding archive; window = the part of
      // the candle history the funding archive actually covers).
      {
        let basisError: string | null = null;
        try {
          if (fundingFetchError) throw new Error(fundingFetchError);
          if (funding.length < 200) {
            throw new Error(
              `arsip funding ${coin.binanceSymbol} hanya berisi ${funding.length} titik data — tidak cukup untuk backtest basis`,
            );
          }
          const firstFundingT = funding[0]?.t ?? 0;
          const candleMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
          const sub = candles.filter((c) => c.t >= firstFundingT - candleMs);
          if (sub.length < 300) {
            throw new Error(
              `riwayat funding ${coin.binanceSymbol} baru mulai ${isoDate(firstFundingT)} — jendela yang bisa diuji kurang dari 300 candle`,
            );
          }
          const subCx = buildCandleCtx(sub);
          const subBench = runBenchmark(sub);
          const fundingSource = fundingSourceStr;
          const evaluated = BASIS_CATALOG.map((cfg) => ({
            cfg,
            m: runBasis(subCx, sub, funding, cfg, settings, false),
          }));
          const winner = [...evaluated].sort((a, b) => b.m.apr - a.m.apr)[0];
          if (!winner) throw new Error("Tidak ada konfigurasi basis yang terhitung.");
          const winnerFull = runBasis(
            subCx,
            sub,
            funding,
            winner.cfg,
            settings,
            true,
          );
          for (const { cfg, m } of evaluated) {
            const isWinner = cfg.key === winner.cfg.key;
            rows.push({
              family: "basis",
              configKey: cfg.key,
              label: cfg.label,
              short: cfg.short,
              params: {
                thresholdPct: cfg.thresholdPct,
                maxHoldHours: cfg.maxHoldHours,
              },
              stats: isWinner ? winnerFull.stats : m.stats,
              m: isWinner ? winnerFull : m,
              rowSource: source,
              rowFundingSource: fundingSource,
              rowCandleCount: sub.length,
              rowFirstDate: isoDate(sub[0]?.t ?? coin.startMs),
              rowLastDate: isoDate(sub[sub.length - 1]?.t ?? Date.now()),
              rowBenchmarkTotal: subBench.totalReturn,
              winnerCurveJson: isWinner
                ? JSON.stringify(winnerFull.curve)
                : "",
              benchmarkCurveJson: isWinner
                ? JSON.stringify(subBench.curve)
                : "",
            });
          }
        } catch (e) {
          basisError =
            e instanceof Error
              ? e.message
              : "Data funding untuk aset ini gagal diambil.";
        }
        if (basisError) {
          // Sentinel row: loadFamilies surfaces this as basisError.
          rows.push({
            family: "basis",
            configKey: "__error__",
            label: basisError,
            short: "",
            params: {},
            stats: {},
            m: {
              totalReturn: 0,
              apr: 0,
              ret2023: 0,
              ret2024: 0,
              ret2025: 0,
              ret2026: 0,
              maxDrawdown: 0,
              winRate: 0,
              trades: 0,
              sharpe: 0,
              finalEquity: 0,
              curve: [],
              eqSeries: null,
              tradeList: [],
              stats: {},
            },
            rowSource: source,
            rowFundingSource: "",
            rowCandleCount: 0,
            rowFirstDate: "",
            rowLastDate: "",
            rowBenchmarkTotal: 0,
            winnerCurveJson: "",
            benchmarkCurveJson: "",
          });
        }
      }

      const rowValues = rows.map((r) => ({
        family: r.family,
        coin: coin.id,
        timeframe: tf,
        source: r.rowSource,
        fundingSource: r.rowFundingSource,
        candleCount: r.rowCandleCount,
        firstDate: r.rowFirstDate,
        lastDate: r.rowLastDate,
        settingsJson: JSON.stringify(settings),
        configKey: r.configKey,
        label: r.label,
        short: r.short,
        paramsJson: JSON.stringify(r.params),
        statsJson: JSON.stringify(r.stats),
        totalReturn: r.m.totalReturn,
        apr: r.m.apr,
        ret2023: r.m.ret2023,
        ret2024: r.m.ret2024,
        ret2025: r.m.ret2025,
        ret2026: r.m.ret2026,
        maxDrawdown: r.m.maxDrawdown,
        winRate: r.m.winRate,
        trades: r.m.trades,
        sharpe: r.m.sharpe,
        finalEquity: r.m.finalEquity,
        benchmarkTotal: r.rowBenchmarkTotal,
        winnerCurveJson: r.winnerCurveJson,
        benchmarkCurveJson: r.benchmarkCurveJson,
      }));
      const db = ctx.db<typeof schema>();
      await db.delete(schema.familyResults);
      const statements: BatchItem<"sqlite">[] = rowValues.map((v) =>
        db.insert(schema.familyResults).values({ ...v, runAt }),
      );
      for (let i = 0; i < statements.length; i += 100) {
        const chunk = statements.slice(i, i + 100);
        const [head, ...rest] = chunk;
        if (head) await db.batch([head, ...rest]);
      }

      // Register the fresh result (header payload + one row per
      // configuration) so an identical repeat is served, not rerun.
      await cacheStore(ctx, {
        key: headerKey,
        mode: "families",
        coin: coin.id,
        timeframe: tf,
        configKey: null,
        config: null,
        settings: costs,
        fingerprint: fp,
        result: {
          runAt: runAt.toISOString(),
          rows: rowValues,
        } satisfies RowsCachePayload,
        computedAt: runAt,
      });
      for (const r of rows) {
        if (r.configKey === "__error__") continue;
        const cfg = {
          family: r.family,
          configKey: r.configKey,
          params: r.params,
        };
        await cacheStore(
          ctx,
          {
            key: cacheKeyFor({
              mode: "families",
              coin: coin.id,
              timeframe: tf,
              config: cfg,
              settings: costs,
              fingerprint: fp,
            }),
            mode: "families",
            coin: coin.id,
            timeframe: tf,
            configKey: r.configKey,
            config: cfg,
            settings: costs,
            fingerprint: fp,
            result: {
              ...cfg,
              label: r.label,
              short: r.short,
              stats: r.stats,
              totalReturn: r.m.totalReturn,
              apr: r.m.apr,
              ret2023: r.m.ret2023,
              ret2024: r.m.ret2024,
              ret2025: r.m.ret2025,
              ret2026: r.m.ret2026,
              maxDrawdown: r.m.maxDrawdown,
              winRate: r.m.winRate,
              trades: r.m.trades,
              sharpe: r.m.sharpe,
              finalEquity: r.m.finalEquity,
              benchmarkTotal: r.rowBenchmarkTotal,
            },
            computedAt: runAt,
          },
          { prune: false },
        );
      }
      await pruneCacheGroup(ctx, "families", coin.id, tf);

      const snap = await loadSnapshot(ctx);
      snap.cache.served = {
        mode: "families",
        fromCache: false,
        computedAt: runAt.toISOString(),
        candleCount: fp.candleCount,
        lastDate: fullLast,
      };
      ctx.invalidateQueries();
      return snap;
    },
  }),

  runPortfolio: defineAction({
    description:
      "Combined portfolio test: replays three winning legs on one asset/timeframe — the basis (funding harvest) winner and the grid winner of the alternative-family catalogs, plus the current search snapshot's winning trend configuration replayed as-is on this asset/timeframe — then blends their equity curves with static capital weights (split once, never rebalanced) under four allocation presets (equal thirds; basis-heavy 50%; grid-heavy 50%; trend-heavy 50%). The basis leg is picked on the funding archive's own window exactly like runFamilies, then re-run on the full candle grid (flat in cash before the funding archive starts); when the funding archive is missing or too short, the basis leg is omitted, the remaining legs' weights are renormalized, and the reason is stored as basisError. Stores one row per preset with the combined curve and per-year returns next to each leg's standalone metrics, and returns the full snapshot including the portfolio. Hasil tersimpan: the blend is registered under a deterministic key (engine version + asset/timeframe + cost settings + candle/funding fingerprints + the trend leg's configuration key); an identical repeat serves the stored presets, and a changed trend-leg winner changes the key and forces a real recompute. Historical backtest only — no paper or live trading.",
    request: z.object({
      coin: coinEnum.default("SOL"),
      timeframe: z.enum(["15m", "1h", "1d"]).default("1d"),
      feePct: z.number().min(0).max(1).default(0.05),
      fundingPctPerDay: z.number().min(0).max(0.5).default(0.02),
      leverage: z.number().int().min(1).max(10).default(1),
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<Snapshot> {
      const coin = coinOf(args.coin);
      const tf = args.timeframe;
      const settings: Settings = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
        timeframe: tf,
        coin: coin.id,
      };
      const db = ctx.db<typeof schema>();

      // ---- Trend leg source: the current snapshot's APR winner.
      // Its configuration is replayed as-is on this asset/timeframe
      // (the same replay the cross-asset validation performs).
      const runs = await db
        .select()
        .from(schema.backtestRuns)
        .orderBy(desc(schema.backtestRuns.id))
        .limit(1);
      const runRow = runs[0];
      if (!runRow) {
        throw new Error(
          "Belum ada hasil pencarian strategi — jalankan pencarian dulu, karena kaki tren portofolio memakai konfigurasi pemenangnya.",
        );
      }
      const winRows = await db
        .select()
        .from(schema.strategyResults)
        .where(eq(schema.strategyResults.runId, runRow.id))
        .orderBy(desc(schema.strategyResults.apr))
        .limit(1);
      const winRow = winRows[0];
      if (!winRow) {
        throw new Error(
          "Hasil pencarian tidak punya konfigurasi pemenang untuk kaki tren portofolio.",
        );
      }
      const trendStoredSettings = JSON.parse(
        runRow.settingsJson,
      ) as Settings;
      const trendSourceCoin = trendStoredSettings.coin ?? "SOL";
      const trendSourceTimeframe = trendStoredSettings.timeframe ?? "1d";
      const trendExit = parseExitJson(winRow.exitJson);
      const trendModules = JSON.parse(winRow.modulesJson) as string[];
      const trendVariants = JSON.parse(winRow.variantsJson) as Record<
        string,
        string
      >;

      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const { candles, source } = await fetchCandles(tf, fetchCsv, coin);
      if (candles.length < 300) {
        throw new Error(
          "Data candle tidak cukup untuk backtest pada timeframe ini. Coba lagi sebentar.",
        );
      }
      const benchmark = runBenchmark(candles);
      const cx = buildCandleCtx(candles);
      const runAt = new Date();
      const isoDate = (t: number) => new Date(t).toISOString().slice(0, 10);
      const firstDate = isoDate(candles[0]?.t ?? coin.startMs);
      const lastDate = isoDate(candles[candles.length - 1]?.t ?? Date.now());

      // Hasil tersimpan: the portfolio result is a function of the
      // asset/timeframe candles, the cost settings, and the trend
      // leg's configuration (the grid/basis winners are themselves
      // deterministic functions of the same inputs, so the trend
      // key changing is what invalidates a stored blend). The
      // funding series is fetched up front because the basis leg
      // depends on it — it is part of the fingerprint, and the
      // basis block below consumes this same fetch.
      const costs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
      };
      let funding: Awaited<ReturnType<typeof fetchFundingRates>> = [];
      let fundingFetchError: string | null = null;
      try {
        funding = await fetchFundingRates(fetchCsv, coin);
      } catch (e) {
        fundingFetchError =
          e instanceof Error
            ? e.message
            : "Data funding untuk aset ini gagal diambil.";
      }
      const fundingSourceStr =
        funding.length > 0
          ? `Arsip funding rate Binance Futures · ${coin.binanceSymbol} per 8 jam ` +
            `(${isoDate(funding[0]?.t ?? 0)} — ${isoDate(funding[funding.length - 1]?.t ?? Date.now())})`
          : "";
      const fp: DataFingerprint = {
        ...fingerprintOf(candles, source),
        funding: funding.length > 0 ? { source: fundingSourceStr } : null,
      };
      const portfolioConfig = {
        trendComboKey: winRow.comboKey,
        trendSourceCoin,
        trendSourceTimeframe,
      };
      const headerKey = cacheKeyFor({
        mode: "portfolio",
        coin: coin.id,
        timeframe: tf,
        config: portfolioConfig,
        settings: costs,
        fingerprint: fp,
      });
      const cacheHit = await cacheLookup<RowsCachePayload>(ctx, headerKey);
      if (cacheHit) {
        await restorePortfolioRows(ctx, cacheHit.result);
        const snap = await loadSnapshot(ctx);
        snap.cache.served = {
          mode: "portfolio",
          fromCache: true,
          computedAt: cacheHit.computedAt.toISOString(),
          candleCount: fp.candleCount,
          lastDate,
        };
        ctx.invalidateQueries();
        return snap;
      }

      const legFromFamily = (
        leg: PortfolioLegId,
        cfg: GridConfig | BasisConfig,
        m: FamilyMetrics,
      ): PortfolioLegEval => ({
        leg,
        configKey: cfg.key,
        label: cfg.label,
        short: cfg.short,
        params:
          leg === "grid"
            ? {
                spacingPct: (cfg as GridConfig).spacingPct,
                rangePct: (cfg as GridConfig).rangePct,
                maxLots: (cfg as GridConfig).maxLots,
              }
            : {
                thresholdPct: (cfg as BasisConfig).thresholdPct,
                maxHoldHours: (cfg as BasisConfig).maxHoldHours,
              },
        modules: [],
        variants: {},
        exit: null,
        totalReturn: m.totalReturn,
        apr: m.apr,
        ret2023: m.ret2023,
        ret2024: m.ret2024,
        ret2025: m.ret2025,
        ret2026: m.ret2026,
        maxDrawdown: m.maxDrawdown,
        winRate: m.winRate,
        trades: m.trades,
        sharpe: m.sharpe,
        finalEquity: m.finalEquity,
        curve: m.curve,
        series: m.eqSeries ?? new Float64Array(cx.n).fill(1),
      });

      // ---- Grid leg (candles only — every asset qualifies).
      const gridEvaluated = GRID_CATALOG.map((cfg) => ({
        cfg,
        m: runGrid(cx, candles, cfg, settings, false),
      }));
      const gridWinner = [...gridEvaluated].sort(
        (a, b) => b.m.apr - a.m.apr,
      )[0];
      if (!gridWinner) throw new Error("Tidak ada konfigurasi grid yang terhitung.");
      const gridFull = runGrid(cx, candles, gridWinner.cfg, settings, true);
      const gridLeg = legFromFamily("grid", gridWinner.cfg, gridFull);

      // ---- Basis leg: winner picked on the funding archive's own
      // window (exactly like runFamilies), then re-run on the full
      // candle grid for blending — before the funding archive starts
      // the leg simply sits in cash (no funding data, no position).
      let basisLeg: PortfolioLegEval | null = null;
      let basisError: string | null = null;
      let fundingSource = "";
      try {
        if (fundingFetchError) throw new Error(fundingFetchError);
        if (funding.length < 200) {
          throw new Error(
            `arsip funding ${coin.binanceSymbol} hanya berisi ${funding.length} titik data — tidak cukup untuk backtest basis`,
          );
        }
        const firstFundingT = funding[0]?.t ?? 0;
        const candleMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
        const sub = candles.filter((c) => c.t >= firstFundingT - candleMs);
        if (sub.length < 300) {
          throw new Error(
            `riwayat funding ${coin.binanceSymbol} baru mulai ${isoDate(firstFundingT)} — jendela yang bisa diuji kurang dari 300 candle`,
          );
        }
        const subCx = buildCandleCtx(sub);
        fundingSource = fundingSourceStr;
        const evaluated = BASIS_CATALOG.map((cfg) => ({
          cfg,
          m: runBasis(subCx, sub, funding, cfg, settings, false),
        }));
        const winner = [...evaluated].sort((a, b) => b.m.apr - a.m.apr)[0];
        if (!winner) throw new Error("Tidak ada konfigurasi basis yang terhitung.");
        const full = runBasis(cx, candles, funding, winner.cfg, settings, true);
        if (!full.eqSeries) throw new Error("Kurva basis tidak terhitung.");
        basisLeg = legFromFamily("basis", winner.cfg, full);
      } catch (e) {
        basisError =
          e instanceof Error
            ? e.message
            : "Data funding untuk aset ini gagal diambil.";
      }

      // ---- Trend leg: the snapshot winner replayed on these candles.
      const variantSignals = memoVariantSignals(coin.id, tf, candles);
      const ev = makeEvaluator(cx, variantSignals, candles, settings);
      const trendEntry = makeEntry(
        trendModules as ModuleId[],
        trendVariants,
      );
      const trendExitCfg: ExitConfig = {
        key: trendExit.key,
        mode: trendExit.mode as ExitConfig["mode"],
        indicator: (trendExit.indicator as ModuleId | null) ?? null,
        tpPct: trendExit.tpPct,
        slPct: trendExit.slPct,
        label: trendExit.label,
        short: trendExit.short,
      };
      const trendExitSig =
        trendExitCfg.mode === "indicator" && trendExitCfg.indicator
          ? ev.sigOf(trendExitCfg.indicator, "std")
          : null;
      const trendFull = runCombo(
        cx,
        ev.voteOf(trendEntry),
        trendExitCfg,
        trendExitSig,
        settings,
        true,
        candles,
      );
      if (!trendFull.eqSeries)
        throw new Error("Kurva kaki tren tidak terhitung.");
      const trendLeg: PortfolioLegEval = {
        leg: "trend",
        configKey: winRow.comboKey,
        label: `${trendModules
          .map((m) => m.toUpperCase())
          .join(" + ")} · ${trendExit.label}`,
        short: "Tren (pemenang pencarian)",
        params: {},
        modules: trendModules,
        variants: trendVariants,
        exit: trendExit,
        totalReturn: trendFull.totalReturn,
        apr: trendFull.apr,
        ret2023: trendFull.ret2023,
        ret2024: trendFull.ret2024,
        ret2025: trendFull.ret2025,
        ret2026: trendFull.ret2026,
        maxDrawdown: trendFull.maxDrawdown,
        winRate: trendFull.winRate,
        trades: trendFull.trades,
        sharpe: trendFull.sharpe,
        finalEquity: trendFull.finalEquity,
        curve: trendFull.curve,
        series: trendFull.eqSeries,
      };

      const legs: PortfolioLegEval[] = [
        ...(basisLeg ? [basisLeg] : []),
        gridLeg,
        trendLeg,
      ];
      const totalTrades = legs.reduce((s, l) => s + l.trades, 0);
      const yearSet = new Set<number>();
      for (const y of cx.yearOf) {
        if (y >= 2023 && y <= 2026) yearSet.add(y);
      }
      const yearsList = [...yearSet].sort((a, b) => a - b);

      const legsJson = JSON.stringify(
        legs.map(({ series: _series, ...rest }) => rest),
      );

      type PresetRow = {
        presetKey: string;
        presetLabel: string;
        weights: Record<string, number>;
        m: FamilyMetrics;
        yearsPositive: number;
      };
      const presetRows: PresetRow[] = PORTFOLIO_PRESETS.map((preset) => {
        // Renormalize over the legs that actually exist (the basis
        // leg is absent when its funding archive is unusable).
        const avail = legs
          .map((l) => ({ leg: l, w: preset.weights[l.leg] }))
          .filter((x) => x.w > 0);
        const wSum = avail.reduce((s, x) => s + x.w, 0) || 1;
        const weights: Record<string, number> = {};
        const parts = avail.map((x) => {
          const w = x.w / wSum;
          weights[x.leg.leg] = w;
          return { series: x.leg.series, weight: w };
        });
        const m = combineLegSeries(cx, candles, settings, parts, totalTrades);
        const rets: Record<number, number> = {
          2023: m.ret2023,
          2024: m.ret2024,
          2025: m.ret2025,
          2026: m.ret2026,
        };
        return {
          presetKey: preset.key,
          presetLabel: preset.label,
          weights,
          m,
          yearsPositive: yearsList.filter((y) => (rets[y] ?? 0) > 0).length,
        };
      });

      const rowValues = presetRows.map((r, idx) => ({
        coin: coin.id,
        timeframe: tf,
        source,
        fundingSource,
        candleCount: candles.length,
        firstDate,
        lastDate,
        settingsJson: JSON.stringify(settings),
        trendSourceCoin,
        trendSourceTimeframe,
        basisError,
        presetKey: r.presetKey,
        presetLabel: r.presetLabel,
        weightsJson: JSON.stringify(r.weights),
        legsJson: idx === 0 ? legsJson : "[]",
        totalReturn: r.m.totalReturn,
        apr: r.m.apr,
        ret2023: r.m.ret2023,
        ret2024: r.m.ret2024,
        ret2025: r.m.ret2025,
        ret2026: r.m.ret2026,
        maxDrawdown: r.m.maxDrawdown,
        winRate: r.m.winRate,
        trades: r.m.trades,
        sharpe: r.m.sharpe,
        finalEquity: r.m.finalEquity,
        benchmarkTotal: benchmark.totalReturn,
        yearsPositive: r.yearsPositive,
        yearsWithData: yearsList.length,
        curveJson: JSON.stringify(r.m.curve),
        benchmarkCurveJson: JSON.stringify(benchmark.curve),
      }));
      await db.delete(schema.portfolioResults);
      const statements: BatchItem<"sqlite">[] = rowValues.map((v) =>
        db.insert(schema.portfolioResults).values({ ...v, runAt }),
      );
      for (let i = 0; i < statements.length; i += 100) {
        const chunk = statements.slice(i, i + 100);
        const [head, ...rest] = chunk;
        if (head) await db.batch([head, ...rest]);
      }

      await cacheStore(ctx, {
        key: headerKey,
        mode: "portfolio",
        coin: coin.id,
        timeframe: tf,
        configKey: null,
        config: portfolioConfig,
        settings: costs,
        fingerprint: fp,
        result: {
          runAt: runAt.toISOString(),
          rows: rowValues,
        } satisfies RowsCachePayload,
        computedAt: runAt,
      });

      const snap = await loadSnapshot(ctx);
      snap.cache.served = {
        mode: "portfolio",
        fromCache: false,
        computedAt: runAt.toISOString(),
        candleCount: fp.candleCount,
        lastDate,
      };
      ctx.invalidateQueries();
      return snap;
    },
  }),

  getWideLatest: defineAction({
    description:
      "Returns the latest Pencarian Luas (wide search) run — status, stage, calibration measurement, planned vs executed configuration counts overall and per indicator-count category, the benchmark and winner curve once done — plus the best stored configuration per category and the top 10 overall. Pass coin+timeframe to read that asset/timeframe's run instead of the most recent one. Pass onlyDone to read the most recent FINISHED run instead (the UI uses this to keep a completed run's results — Dry Run creation and trade history — reachable while a newer run for another asset/timeframe is still running). The wide search never touches the main search snapshot.",
    request: z.object({
      coin: coinEnum.optional(),
      timeframe: z.enum(["15m", "1h", "1d"]).optional(),
      onlyDone: z.boolean().optional(),
    }),
    response: wideSnapshotShape,
    async handler(ctx, args): Promise<WideSnapshot> {
      return loadWideSnapshot(ctx, args.coin, args.timeframe, args.onlyDone);
    },
  }),

  getWideCategory: defineAction({
    description:
      "Returns stored Pencarian Luas rows for ONE indicator-count category (1, 2, 3, 4, or 5 = sizes 5–9) of the latest wide run (or the run named by runId), sorted by APR desc. Category 1 stores every evaluated configuration, so pass module (e.g. 'rsi') to read one indicator's complete table — all its parameter variants × all applicable exit rules; without a module, category 1 returns its top 200 by APR. Other categories store at most 200 rows and are returned whole. Also returns how many configurations were tested in that category (the 'best of N tested' denominator).",
    request: z.object({
      category: z.number().int().min(1).max(5),
      module: z.string().min(1).max(20).optional(),
      runId: z.number().int().positive().optional(),
    }),
    response: wideCategoryShape,
    async handler(ctx, args): Promise<WideCategoryOut> {
      const db = ctx.db<typeof schema>();
      let run: WideRunRow | null = null;
      if (args.runId !== undefined) {
        const rows = await db
          .select()
          .from(schema.wideRuns)
          .where(eq(schema.wideRuns.id, args.runId));
        run = rows[0] ?? null;
      } else {
        run = await loadWideRunRow(ctx);
      }
      if (!run) {
        return {
          runId: null,
          status: "none",
          stage: "",
          category: args.category,
          module: args.module ?? null,
          tested: 0,
          storedTotal: 0,
          rows: [],
        };
      }
      const counts = parseWideCounts(run.countsJson);
      const all = await db
        .select()
        .from(schema.wideResults)
        .where(eq(schema.wideResults.runId, run.id))
        .orderBy(desc(schema.wideResults.apr));
      const catRows = all.filter(
        (r) => r.stage === "final" && r.category === args.category,
      );
      let rows = catRows;
      if (args.module) {
        rows = catRows.filter((r) =>
          (JSON.parse(r.modulesJson) as string[]).includes(args.module as string),
        );
      } else if (args.category === 1) {
        rows = catRows.slice(0, 200);
      }
      return {
        runId: run.id,
        status: run.status,
        stage: run.stage,
        category: args.category,
        module: args.module ?? null,
        tested: counts.executed[String(args.category)] ?? 0,
        storedTotal: catRows.length,
        rows: rows.map(wideResultRowOut),
      };
    },
  }),

  startWideSearch: defineAction({
    description:
      "Starts (or resumes) a Pencarian Luas wide-search run for one asset/timeframe: full Cartesian parameter grid for indicator subsets of size 1–4 (120 parameter variants across the 9 modules), sizes 5–9 on a reduced 2-core + legacy-std variant list, and a 31-rule exit grid (10 percent TP/SL pairs, signal flip, 5 own-indicator reversal exits, 9 trailing stops, 3 time limits, 3 ATR stops — indicator/ATR exits only where their module is in the configuration). First measures the engine's real throughput on ≥2.000 sampled configurations (calibration) and lets that measurement choose single-stage (projected ≤ 3 h on the full window) vs two-stage (all pairs on 2023–2024, best ±5.000 per category re-evaluated on the full window). Then processes the first bounded chunk (±45 s) and returns the run; advanceWideSearch continues it. An unfinished run for the same asset/timeframe/settings is resumed, never duplicated; a FINISHED run for the same asset/timeframe/settings whose stored candle fingerprint still matches freshly fetched data is served as-is (servedFromCache: true), never restarted from zero; a differently-configured run, or one whose data has since advanced, is replaced by a new run. Stored results are per indicator-count category (category 1 complete; others top 200 with a 40% per-exit-family cap). Historical backtest only.",
    request: z.object({
      coin: coinEnum.default("SOL"),
      timeframe: z.enum(["15m", "1h", "1d"]).default("1d"),
      feePct: z.number().min(0).max(1).default(0.05),
      fundingPctPerDay: z.number().min(0).max(1).default(0.02),
      leverage: z.number().min(1).max(20).default(1),
      budgetMs: z.number().int().min(1000).max(540000).optional(),
    }),
    response: wideRunShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<WideRunOut> {
      const db = ctx.db<typeof schema>();
      const coin = coinOf(args.coin);
      const settings: Settings = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
        timeframe: args.timeframe,
        coin: coin.id,
      };
      const settingsJson = JSON.stringify(settings);
      const existing = await loadWideRunRow(ctx, coin.id, args.timeframe);
      if (
        existing &&
        existing.status === "running" &&
        existing.settingsJson === settingsJson
      ) {
        return wideRunOut(existing);
      }
      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const { candles, source } = await fetchCandles(
        args.timeframe,
        fetchCsv,
        coin,
      );
      if (candles.length < 300) {
        throw new Error(
          "Data candle tidak cukup untuk pencarian luas pada timeframe ini. Coba lagi sebentar.",
        );
      }
      // Registry (hasil tersimpan for the wide mode): a FINISHED run
      // for the same asset/timeframe/settings whose stored data
      // fingerprint still matches the freshly fetched candles is
      // served as-is — never restarted from zero. Changed data (new
      // candles) means a genuinely different run, which falls
      // through to the replace path below; a RUNNING run is never
      // touched by this check (the resume path above owns it).
      if (
        existing &&
        existing.status === "done" &&
        existing.settingsJson === settingsJson &&
        existing.candleCount === candles.length &&
        existing.source === source &&
        existing.firstDate ===
          new Date(candles[0]?.t ?? coin.startMs).toISOString().slice(0, 10) &&
        existing.lastDate ===
          new Date(candles[candles.length - 1]?.t ?? Date.now())
            .toISOString()
            .slice(0, 10)
      ) {
        return { ...wideRunOut(existing), servedFromCache: true };
      }
      const resolver = memoWideResolver(coin.id, args.timeframe, candles);
      const plan = widePlanCounts();
      const cal = await calibrateWide(candles, resolver, settings);
      const stageMode = cal.projectedHours <= 3 ? "single" : "two";
      if (existing) {
        await db
          .delete(schema.wideResults)
          .where(eq(schema.wideResults.runId, existing.id));
        await db
          .delete(schema.wideRuns)
          .where(eq(schema.wideRuns.id, existing.id));
      }
      const nowDate = new Date();
      const inserted = await db
        .insert(schema.wideRuns)
        .values({
          createdAt: nowDate,
          updatedAt: nowDate,
          status: "running",
          stage: "main",
          stageMode,
          coin: coin.id,
          timeframe: args.timeframe,
          settingsJson,
          source,
          candleCount: candles.length,
          firstDate: new Date(candles[0]?.t ?? coin.startMs)
            .toISOString()
            .slice(0, 10),
          lastDate: new Date(candles[candles.length - 1]?.t ?? Date.now())
            .toISOString()
            .slice(0, 10),
          combosPlanned: plan.totalPairs,
          combosExecuted: 0,
          combosStageA: 0,
          combosStageB: 0,
          cursorEntry: 0,
          cursorCandidate: 0,
          calibrationJson: JSON.stringify({
            measuredPairs: cal.measuredPairs,
            pairsPerSec: Math.round(cal.pairsPerSec),
            projectedHours: Math.round(cal.projectedHours * 100) / 100,
            stageMode,
          }),
          countsJson: JSON.stringify({
            planned: plan.perCategory,
            executed: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 },
          }),
          benchmarkJson: "",
          winnerCurveJson: "",
          benchmarkCurveJson: "",
          error: null,
        })
        .returning();
      const runRow = inserted[0];
      if (!runRow) throw new Error("Run pencarian luas gagal dibuat.");
      try {
        await processWideChunk(ctx, runRow, args.budgetMs ?? 45000);
      } catch (e) {
        await db
          .update(schema.wideRuns)
          .set({
            status: "error",
            error:
              e instanceof Error ? e.message : "Chunk pencarian luas gagal.",
            updatedAt: new Date(),
          })
          .where(eq(schema.wideRuns.id, runRow.id));
      }
      const fresh = await loadWideRunRow(ctx, coin.id, args.timeframe);
      if (!fresh) throw new Error("Run pencarian luas hilang setelah dibuat.");
      ctx.invalidateQueries();
      return wideRunOut(fresh);
    },
  }),

  advanceWideSearch: defineAction({
    description:
      "Advances a Pencarian Luas run by one bounded chunk (±45 s of evaluation, hard pair cap) and returns the run's status. With runId it advances that run; without, it advances the currently unfinished wide run (and simply returns the latest run when none is unfinished — the scheduled driver relies on this no-op behavior). A run is finished exactly when combos_executed == combos_planned (plus stage-B re-evaluations for two-stage runs). Chunk errors are recorded on the run (status 'error') instead of being thrown, so drivers can surface them.",
    request: z.object({
      runId: z.number().int().positive().optional(),
      budgetMs: z.number().int().min(1000).max(540000).optional(),
    }),
    response: wideRunShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<WideRunOut> {
      const db = ctx.db<typeof schema>();
      let run: WideRunRow | null = null;
      if (args.runId !== undefined) {
        const rows = await db
          .select()
          .from(schema.wideRuns)
          .where(eq(schema.wideRuns.id, args.runId));
        run = rows[0] ?? null;
      } else {
        const rows = await db
          .select()
          .from(schema.wideRuns)
          .orderBy(desc(schema.wideRuns.id));
        run =
          rows.find((r) => r.status === "running") ?? rows[0] ?? null;
      }
      if (!run) {
        throw new Error(
          "Belum ada run pencarian luas — mulai dulu dari mode Pencarian Luas.",
        );
      }
      if (run.status !== "running") return wideRunOut(run);
      try {
        await processWideChunk(ctx, run, args.budgetMs ?? 45000);
      } catch (e) {
        await db
          .update(schema.wideRuns)
          .set({
            status: "error",
            error:
              e instanceof Error ? e.message : "Chunk pencarian luas gagal.",
            updatedAt: new Date(),
          })
          .where(eq(schema.wideRuns.id, run.id));
      }
      const fresh = await loadWideRunRow(ctx, run.coin, run.timeframe);
      if (!fresh) throw new Error("Run pencarian luas tidak ditemukan lagi.");
      ctx.invalidateQueries();
      return wideRunOut(fresh);
    },
  }),

  runSelective: defineAction({
    description:
      "Selective mode — the user's requested style: at most maxPerDay (1–3, default 3) position entries per UTC day, and zero entries on days without a suitable setup is normal. Fetches fresh 1h candles (entry timing) and daily candles (regime gate) for the chosen asset over the same full history as the main search. The daily gate uses the PREVIOUS day's close: a day is open for longs only when close and EMA20 are both above EMA50 with ADX(14) > 20 (mirrored for shorts); otherwise the strategy is forced flat that whole day, and a position may only be held in the gate's direction. Entries are searched with the stage-A scope (all indicator subsets, parameter variants for 1–2 module subsets) under the flip exit, then every 1h exit rule for the 10 best entries — every evaluation enforces the gate and the per-day entry cap (a flip counts as a new entry; at the cap the position goes/stays flat). Stores the top 20 configurations with per-day statistics (total days, days with entries, flat days, gate-blocked days, entries per day) and the winner's equity curve; the winner is also replayed without the gate and cap so the snapshot shows what the rules changed. Returns the full snapshot including the selective result. Hasil tersimpan: the result is registered under a deterministic key (engine version + asset + maxPerDay + cost settings + fingerprints of BOTH the 1h and daily series); an identical repeat on identical data serves the stored rows without re-running the search. Historical backtest only — no paper or live trading.",
    request: z.object({
      coin: coinEnum.default("SOL"),
      feePct: z.number().min(0).max(1).default(0.05),
      fundingPctPerDay: z.number().min(0).max(0.5).default(0.02),
      leverage: z.number().int().min(1).max(10).default(1),
      maxPerDay: z.number().int().min(1).max(3).default(3),
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<Snapshot> {
      const coin = coinOf(args.coin);
      const maxPerDay = args.maxPerDay;
      const settings: Settings = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
        timeframe: "1h",
        coin: coin.id,
      };
      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const hourly = await fetchCandles("1h", fetchCsv, coin);
      if (hourly.candles.length < 300) {
        throw new Error(
          "Data candle 1 jam tidak cukup untuk mode selektif. Coba lagi sebentar.",
        );
      }
      const daily = await fetchCandles("1d", fetchCsv, coin);
      if (daily.candles.length < 100) {
        throw new Error(
          "Data candle harian tidak cukup untuk gerbang rezim mode selektif. Coba lagi sebentar.",
        );
      }
      const candles = hourly.candles;

      // Hasil tersimpan: selective results depend on BOTH series
      // (1h entry timing + daily regime gate), so the fingerprint
      // carries both; maxPerDay is part of the key via extra.
      const costs = {
        feePct: args.feePct,
        fundingPctPerDay: args.fundingPctPerDay,
        leverage: args.leverage,
      };
      const fp: DataFingerprint = {
        ...fingerprintOf(candles, hourly.source),
        daily: {
          firstDate: isoDayOf(daily.candles[0]?.t ?? coin.startMs),
          lastDate: isoDayOf(
            daily.candles[daily.candles.length - 1]?.t ?? Date.now(),
          ),
          source: daily.source,
        },
      };
      const headerKey = cacheKeyFor({
        mode: "selective",
        coin: coin.id,
        timeframe: "1h",
        config: null,
        settings: costs,
        extra: { maxPerDay },
        fingerprint: fp,
      });
      const cacheHit = await cacheLookup<RowsCachePayload>(ctx, headerKey);
      if (cacheHit) {
        await restoreSelectiveRows(ctx, cacheHit.result);
        const snap = await loadSnapshot(ctx);
        snap.cache.served = {
          mode: "selective",
          fromCache: true,
          computedAt: cacheHit.computedAt.toISOString(),
          candleCount: fp.candleCount,
          lastDate: isoDayOf(fp.lastCandleT),
        };
        ctx.invalidateQueries();
        return snap;
      }

      const benchmark = runBenchmark(candles);
      const cx = buildCandleCtx(candles);
      const gate = buildDailyGate(daily.candles, candles);
      const variantSignals = memoVariantSignals(coin.id, "1h", candles);
      const sigOf = (mod: ModuleId, variant: string): Int8Array => {
        const s = variantSignals.get(`${mod}:${variant}`);
        if (!s) throw new Error(`Sinyal hilang: ${mod}:${variant}`);
        return s;
      };
      const voteCache = new Map<string, Int8Array>();
      const voteOf = (entry: EntryConfig): Int8Array => {
        const hit = voteCache.get(entry.entryKey);
        if (hit) return hit;
        const sigs = entry.modules.map((m) =>
          sigOf(m, entry.variants[m] ?? "std"),
        );
        const vote = new Int8Array(cx.n);
        for (let i = 0; i < cx.n; i++) {
          let sum = 0;
          for (const sg of sigs) sum += sg[i] ?? 0;
          vote[i] = sum > 0 ? 1 : sum < 0 ? -1 : 0;
        }
        voteCache.set(entry.entryKey, vote);
        return vote;
      };

      type SelEval = {
        entry: EntryConfig;
        exit: ExitConfig;
        m: SelectiveMetrics;
      };
      const evaluated = new Map<string, SelEval>();
      const evalSel = (entry: EntryConfig, exitCfg: ExitConfig): SelEval => {
        const key = `${entry.entryKey}|${exitCfg.key}`;
        const cached = evaluated.get(key);
        if (cached) return cached;
        const exitSig =
          exitCfg.mode === "indicator" && exitCfg.indicator
            ? sigOf(exitCfg.indicator, "std")
            : null;
        const m = runComboSelective(
          cx,
          voteOf(entry),
          exitCfg,
          exitSig,
          settings,
          false,
          candles,
          gate,
          maxPerDay,
        );
        const row: SelEval = { entry, exit: exitCfg, m };
        evaluated.set(key, row);
        return row;
      };

      // Stage A scope (same entry set as the main search) with the
      // flip exit, then every 1h exit rule for the 10 best entries.
      for (const entry of stageAEntries()) evalSel(entry, FLIP_EXIT);
      const topEntries = [...evaluated.values()]
        .sort((a, b) => b.m.apr - a.m.apr)
        .slice(0, 10);
      const exitCatalog = exitCatalogFor("1h");
      for (const seed of topEntries) {
        for (const exitCfg of exitCatalog) {
          if (exitCfg.key === FLIP_EXIT.key) continue;
          evalSel(seed.entry, exitCfg);
        }
      }

      const all = [...evaluated.values()].sort((a, b) => b.m.apr - a.m.apr);
      const winner = all[0];
      if (!winner) throw new Error("Tidak ada konfigurasi selektif yang terhitung.");
      const stored = all.slice(0, 20);

      // Winner with its equity curve + the same configuration without
      // the gate and cap, for an honest before/after comparison.
      const winnerExitSig =
        winner.exit.mode === "indicator" && winner.exit.indicator
          ? sigOf(winner.exit.indicator, "std")
          : null;
      const winnerFull = runComboSelective(
        cx,
        voteOf(winner.entry),
        winner.exit,
        winnerExitSig,
        settings,
        true,
        candles,
        gate,
        maxPerDay,
      );
      const winnerPlain = runCombo(
        cx,
        voteOf(winner.entry),
        winner.exit,
        winnerExitSig,
        settings,
        false,
        candles,
      );

      const runAt = new Date();
      const isoDate = (t: number) => new Date(t).toISOString().slice(0, 10);
      const firstDate = isoDate(candles[0]?.t ?? coin.startMs);
      const lastDate = isoDate(candles[candles.length - 1]?.t ?? Date.now());

      const rowValues = stored.map((row) => {
        const isWinner =
          `${row.entry.entryKey}|${row.exit.key}` ===
          `${winner.entry.entryKey}|${winner.exit.key}`;
        const m = isWinner ? winnerFull : row.m;
        const stats: Record<string, number> = { ...m.stats };
        if (isWinner) {
          stats.plainApr = winnerPlain.apr;
          stats.plainTotalReturn = winnerPlain.totalReturn;
          stats.plainTrades = winnerPlain.trades;
          stats.plainMaxDrawdown = winnerPlain.maxDrawdown;
        }
        return {
          coin: coin.id,
          maxPerDay,
          configsTested: evaluated.size,
          source: hourly.source,
          dailySource: daily.source,
          candleCount: candles.length,
          firstDate,
          lastDate,
          settingsJson: JSON.stringify(settings),
          comboKey: `${row.entry.entryKey}|${row.exit.key}`,
          modulesJson: JSON.stringify(row.entry.modules),
          variantsJson: JSON.stringify(row.entry.variants),
          exitJson: JSON.stringify(exitToJson(row.exit)),
          statsJson: JSON.stringify(stats),
          totalReturn: m.totalReturn,
          apr: m.apr,
          ret2023: m.ret2023,
          ret2024: m.ret2024,
          ret2025: m.ret2025,
          ret2026: m.ret2026,
          maxDrawdown: m.maxDrawdown,
          winRate: m.winRate,
          trades: m.trades,
          sharpe: m.sharpe,
          finalEquity: m.finalEquity,
          benchmarkTotal: benchmark.totalReturn,
          winnerCurveJson: isWinner ? JSON.stringify(winnerFull.curve) : "",
          benchmarkCurveJson: isWinner
            ? JSON.stringify(benchmark.curve)
            : "",
        };
      });
      const db = ctx.db<typeof schema>();
      await db.delete(schema.selectiveResults);
      const statements: BatchItem<"sqlite">[] = rowValues.map((v) =>
        db.insert(schema.selectiveResults).values({ ...v, runAt }),
      );
      for (let i = 0; i < statements.length; i += 100) {
        const chunk = statements.slice(i, i + 100);
        const [head, ...rest] = chunk;
        if (head) await db.batch([head, ...rest]);
      }

      // Register the fresh result (header payload + one row per
      // stored configuration) so an identical repeat is served.
      await cacheStore(ctx, {
        key: headerKey,
        mode: "selective",
        coin: coin.id,
        timeframe: "1h",
        configKey: null,
        config: null,
        settings: costs,
        fingerprint: fp,
        result: {
          runAt: runAt.toISOString(),
          rows: rowValues,
        } satisfies RowsCachePayload,
        computedAt: runAt,
      });
      for (const v of rowValues) {
        const cfg = {
          comboKey: v.comboKey,
          modules: JSON.parse(v.modulesJson) as string[],
          variants: JSON.parse(v.variantsJson) as Record<string, string>,
          exit: parseExitJson(v.exitJson),
        };
        await cacheStore(
          ctx,
          {
            key: cacheKeyFor({
              mode: "selective",
              coin: coin.id,
              timeframe: "1h",
              config: cfg,
              settings: costs,
              extra: { maxPerDay },
              fingerprint: fp,
            }),
            mode: "selective",
            coin: coin.id,
            timeframe: "1h",
            configKey: v.comboKey,
            config: cfg,
            settings: costs,
            fingerprint: fp,
            result: {
              ...cfg,
              totalReturn: v.totalReturn,
              apr: v.apr,
              ret2023: v.ret2023,
              ret2024: v.ret2024,
              ret2025: v.ret2025,
              ret2026: v.ret2026,
              maxDrawdown: v.maxDrawdown,
              winRate: v.winRate,
              trades: v.trades,
              sharpe: v.sharpe,
              finalEquity: v.finalEquity,
              benchmarkTotal: v.benchmarkTotal,
            },
            computedAt: runAt,
          },
          { prune: false },
        );
      }
      await pruneCacheGroup(ctx, "selective", coin.id, "1h");

      const snap = await loadSnapshot(ctx);
      snap.cache.served = {
        mode: "selective",
        fromCache: false,
        computedAt: runAt.toISOString(),
        candleCount: fp.candleCount,
        lastDate: isoDayOf(fp.lastCandleT),
      };
      ctx.invalidateQueries();
      return snap;
    },
  }),

  getTrades: defineAction({
    description:
      "Trade history for ONE stored backtest configuration: replays that exact configuration — same indicator modules, parameter variants, exit rule, asset, timeframe, and fee/funding/leverage as its original run, on the same candle window (the stored first/last dates and candle count) — with trade recording on, and returns every individual trade: entry/exit time and price, side, per-trade result %, cumulative result %, exit reason, and an open flag for a trade still open at the end of the data. Works for the main search (mode 'search', key = comboKey), selective mode (mode 'selective', key = comboKey), and the grid/basis families (modes 'grid'/'basis', key = configKey). Also returns the configuration's stored summary trade count and win rate plus a matchesStored flag, because the replay's counts are computed from the same win/loss accounting and must agree. The first replay's list is stored under the configuration's deterministic result key (hasil tersimpan); later opens of the same configuration on the same stored window are served from that store (fromCache: true) instead of replaying again. Historical backtest only — no paper or live trading.",
    
    request: z.object({
      mode: z.enum(["search", "selective", "grid", "basis", "wide"]),
      key: z.string().min(1).max(300),
      coin: coinEnum.optional(),
      timeframe: z.enum(["15m", "1h", "1d"]).optional(),
    }),
    response: tradesResponseShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<TradesResponse> {
      if (args.mode === "search" && args.coin && args.timeframe) {
        const db = ctx.db<typeof schema>();
        const runs = await db
          .select()
          .from(schema.backtestRuns)
          .orderBy(desc(schema.backtestRuns.id))
          .limit(1);
        const cur = runs[0];
        const curSettings = cur ? (JSON.parse(cur.settingsJson) as Settings) : null;
        if (
          !curSettings ||
          (curSettings.coin ?? "SOL") !== args.coin ||
          (curSettings.timeframe ?? "1d") !== args.timeframe
        ) {
          const hit = await cacheLookupLatestByAsset<SearchCachePayload>(
            ctx,
            "search",
            args.coin,
            args.timeframe,
          );
          if (hit) await restoreSearchSnapshot(ctx, hit.result);
        }
      }
      const descriptor = await tradesCacheDescriptor(ctx, args.mode, args.key);
      if (descriptor) {
        const key = cacheKeyFor({
          mode: "trades",
          coin: descriptor.coin,
          timeframe: descriptor.timeframe,
          config: { source: args.mode, key: args.key },
          settings: descriptor.settings,
          fingerprint: descriptor.fingerprint,
        });
        const hit = await cacheLookup<TradesResponse>(ctx, key);
        if (hit) return { ...hit.result, fromCache: true };
        const fresh = await computeTradesReplay(ctx, args);
        if (fresh.trades.length <= 2000) {
          try {
            await cacheStore(ctx, {
              key,
              mode: "trades",
              coin: descriptor.coin,
              timeframe: descriptor.timeframe,
              configKey: args.key,
              config: { source: args.mode, key: args.key },
              settings: descriptor.settings,
              fingerprint: descriptor.fingerprint,
              result: fresh,
              computedAt: new Date(),
            });
          } catch {
            // Storing must never break the response.
          }
        }
        return fresh;
      }
      return computeTradesReplay(ctx, args);
    },
  }),

  startDryRun: defineAction({
    description:
      "Starts a forward PAPER (dry run) simulation of ONE stored configuration — from the search snapshot (sourceKind 'search', sourceKey = comboKey), selective mode ('selective', comboKey), the wide search / Pencarian Luas ('wide', comboKey), or the grid/basis families ('grid'/'basis', configKey). Creates a persistent virtual wallet (default $1.000) with a position-size % and compounding choice (the Demo money-management layer), runs the FIRST evaluation immediately on the last closed candle from the same candle sources as the backtest, and stores the run. The simulation uses the exact same signal/exit/fee/funding engine semantics as the backtest, evaluates only closed candles with next-candle execution (no look-ahead), and logs every evaluation. HARD separation from live: no exchange credentials, no order endpoints — virtual money only. At most 30 runs may be running at once, and a configuration that already has a running dry run is refused instead of duplicated.",
    request: z.object({
      sourceKind: z.enum(["search", "selective", "grid", "basis", "wide"]),
      sourceKey: z.string().min(1).max(300),
      coin: coinEnum.optional(),
      timeframe: z.enum(["15m", "1h", "1d"]).optional(),
      initialCapital: z.number().min(10).max(1000000).default(1000),
      positionSizePct: z.number().min(1).max(100).default(100),
      compounding: z.boolean().default(true),
    }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<Snapshot> {
      const db = ctx.db<typeof schema>();
      if (args.sourceKind === "search" && args.coin && args.timeframe) {
        const curRuns = await db
          .select()
          .from(schema.backtestRuns)
          .orderBy(desc(schema.backtestRuns.id))
          .limit(1);
        const cur = curRuns[0];
        const curSettings = cur ? (JSON.parse(cur.settingsJson) as Settings) : null;
        if (
          !curSettings ||
          (curSettings.coin ?? "SOL") !== args.coin ||
          (curSettings.timeframe ?? "1d") !== args.timeframe
        ) {
          const hit = await cacheLookupLatestByAsset<SearchCachePayload>(
            ctx,
            "search",
            args.coin,
            args.timeframe,
          );
          if (hit) await restoreSearchSnapshot(ctx, hit.result);
        }
      }
      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const existing = await db.select().from(schema.dryrunRuns);
      const running = existing.filter((r) => r.status === "running");
      const duplicate = running.find(
        (r) => r.sourceKind === args.sourceKind && r.sourceKey === args.sourceKey,
      );
      if (duplicate) {
        throw new Error(
          `Konfigurasi ini sudah punya Dry Run yang berjalan (dibuat ${duplicate.createdAt.toLocaleDateString("id-ID")}) — tidak dibuat ganda. Lihat di mode Dry Run.`,
        );
      }
      if (running.length >= 30) {
        throw new Error(
          "Sudah ada 30 dry run yang berjalan — berhenti atau hapus satu dulu sebelum membuat yang baru.",
        );
      }
      // Resolve the stored configuration exactly as stored.
      let coin: CoinDef = COINS.SOL;
      let tf: Timeframe = "1d";
      let settings: Settings = {
        feePct: 0.05,
        fundingPctPerDay: 0.02,
        leverage: 1,
        timeframe: "1d",
        coin: "SOL",
      };
      let cfg: DryConfig = { modules: [], variants: {}, exit: null, label: "", maxPerDay: null };
      let sourceLabel = "";
      let btApr = 0;
      let btTotal = 0;
      let btTrades = 0;
      if (args.sourceKind === "search") {
        const runs = await db
          .select()
          .from(schema.backtestRuns)
          .orderBy(desc(schema.backtestRuns.id))
          .limit(1);
        const run = runs[0];
        if (!run) throw new Error("Belum ada hasil pencarian tersimpan — jalankan mode Pencarian dulu.");
        const rows = await db
          .select()
          .from(schema.strategyResults)
          .where(eq(schema.strategyResults.runId, run.id));
        const row = rows.find((r) => r.comboKey === args.sourceKey);
        if (!row) throw new Error("Konfigurasi pencarian ini tidak ditemukan di snapshot tersimpan.");
        const ss = JSON.parse(run.settingsJson) as Settings;
        settings = { ...ss, timeframe: ss.timeframe ?? "1d", coin: ss.coin ?? "SOL" };
        coin = coinOf(settings.coin);
        tf = settings.timeframe as Timeframe;
        cfg = {
          modules: JSON.parse(row.modulesJson) as string[],
          variants: JSON.parse(row.variantsJson) as Record<string, string>,
          exit: parseExitJson(row.exitJson),
          label: "",
          maxPerDay: null,
        };
        sourceLabel = `Pencarian ${coin.id} · ${tf}`;
        btApr = row.apr; btTotal = row.totalReturn; btTrades = row.trades;
      } else if (args.sourceKind === "selective") {
        const rows = await db.select().from(schema.selectiveResults);
        const row = rows.find((r) => r.comboKey === args.sourceKey);
        if (!row) throw new Error("Konfigurasi mode selektif ini tidak ditemukan di snapshot tersimpan.");
        settings = JSON.parse(row.settingsJson) as Settings;
        coin = coinOf(row.coin);
        tf = "1h";
        settings = { ...settings, timeframe: "1h", coin: coin.id };
        cfg = {
          modules: JSON.parse(row.modulesJson) as string[],
          variants: JSON.parse(row.variantsJson) as Record<string, string>,
          exit: parseExitJson(row.exitJson),
          label: "",
          maxPerDay: row.maxPerDay,
        };
        sourceLabel = `Mode Selektif ${coin.id} · maks ${row.maxPerDay}×/hari`;
        btApr = row.apr; btTotal = row.totalReturn; btTrades = row.trades;
      } else if (args.sourceKind === "wide") {
        const rows = await db
          .select()
          .from(schema.wideResults)
          .where(eq(schema.wideResults.stage, "final"));
        const row = rows.find((r) => r.comboKey === args.sourceKey);
        if (!row) throw new Error("Konfigurasi pencarian luas ini tidak ditemukan di hasil tersimpan.");
        const wideRunRows = await db
          .select()
          .from(schema.wideRuns)
          .where(eq(schema.wideRuns.id, row.runId));
        const wideRun = wideRunRows[0];
        if (!wideRun) throw new Error("Run pencarian luas asal konfigurasi ini tidak ditemukan.");
        const ss = JSON.parse(wideRun.settingsJson) as Settings;
        settings = { ...ss, timeframe: ss.timeframe ?? "1d", coin: ss.coin ?? "SOL" };
        coin = coinOf(settings.coin);
        tf = settings.timeframe as Timeframe;
        cfg = {
          modules: JSON.parse(row.modulesJson) as string[],
          variants: JSON.parse(row.variantsJson) as Record<string, string>,
          exit: parseExitJson(row.exitJson),
          label: "",
          maxPerDay: null,
        };
        sourceLabel = `Pencarian Luas ${coin.id} · ${tf}`;
        btApr = row.apr; btTotal = row.totalReturn; btTrades = row.trades;
      } else {
        const rows = await db
          .select()
          .from(schema.familyResults)
          .where(eq(schema.familyResults.family, args.sourceKind));
        const row = rows.find((r) => r.configKey === args.sourceKey);
        if (!row) throw new Error("Konfigurasi keluarga ini tidak ditemukan di snapshot tersimpan.");
        settings = JSON.parse(row.settingsJson) as Settings;
        coin = coinOf(row.coin);
        tf = row.timeframe as Timeframe;
        settings = { ...settings, timeframe: tf, coin: coin.id };
        cfg = {
          modules: [],
          variants: {},
          exit: null,
          label: row.label,
          maxPerDay: null,
          gridKey: args.sourceKind === "grid" ? row.configKey : undefined,
          basisKey: args.sourceKind === "basis" ? row.configKey : undefined,
        };
        sourceLabel = `${args.sourceKind === "grid" ? "Grid" : "Basis"} ${coin.id} · ${tf}`;
        btApr = row.apr; btTotal = row.totalReturn; btTrades = row.trades;
      }
      const nowDate = new Date();
      // For family runs, remember the creation candle as window start.
      let startCandleT = 0;
      {
        const { candles } = await fetchCandles(tf, fetchCsv, coin);
        const intervalMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
        const closed = candles.filter((c) => c.t + intervalMs <= Date.now());
        startCandleT = closed[closed.length - 1]?.t ?? 0;
      }
      const inserted = await db
        .insert(schema.dryrunRuns)
        .values({
          createdAt: nowDate,
          updatedAt: nowDate,
          status: "running",
          sourceKind: args.sourceKind,
          sourceKey: args.sourceKey,
          sourceLabel,
          coin: coin.id,
          timeframe: tf,
          configJson: JSON.stringify(cfg),
          settingsJson: JSON.stringify(settings),
          initialCapital: args.initialCapital,
          positionSizePct: args.positionSizePct,
          compounding: args.compounding ? 1 : 0,
          balance: args.initialCapital,
          lastCandleT: 0,
          lastPrice: 0,
          nextEvalAt: 0,
          evalCount: 0,
          positionJson: "",
          tradesJson: "[]",
          evaluationsJson: "[]",
          equityCurveJson: "[]",
          stateJson: JSON.stringify({ entriesByDay: {}, startCandleT }),
          backtestApr: btApr,
          backtestTotal: btTotal,
          backtestTrades: btTrades,
        })
        .returning();
      const row = inserted[0];
      if (!row) throw new Error("Dry run gagal dibuat.");
      await evaluateDryRun(ctx, row, fetchCsv, true);
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    },
  }),

  refreshDryRun: defineAction({
    description:
      "Scheduled/manual refresh of dry runs: evaluates every running run (or one run when runId is given) against fresh closed candles from the same sources as the backtest, stepping through each new candle with the same engine semantics, appending audit-log evaluations, updating the virtual balance, open position, trades, and equity snapshots. Candles skipped by downtime are all evaluated in order and the catch-up is marked in the log. Virtual money only — no orders, no credentials.",
    request: z.object({ runId: z.number().int().positive().optional() }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<Snapshot> {
      const db = ctx.db<typeof schema>();
      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const rows = await db.select().from(schema.dryrunRuns);
      for (const row of rows) {
        if (row.status !== "running") continue;
        if (args.runId !== undefined && row.id !== args.runId) continue;
        try {
          await evaluateDryRun(ctx, row, fetchCsv, false);
        } catch {
          // One run's data failure must not block the others; its log
          // simply stays as-is until the next refresh.
        }
      }
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    },
  }),

  stopDryRun: defineAction({
    description:
      "Stops one dry run: any open simulated position is closed at the last evaluated price with the exit fee charged and the trade recorded with reason 'dihentikan user', then the run is marked stopped. Virtual money only.",
    request: z.object({ runId: z.number().int().positive() }),
    response: snapshotShape,
    async handler(ctx, args): Promise<Snapshot> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.dryrunRuns)
        .where(eq(schema.dryrunRuns.id, args.runId));
      const row = rows[0];
      if (!row) throw new Error("Dry run tidak ditemukan.");
      if (row.status === "running" && row.positionJson) {
        const settings = JSON.parse(row.settingsJson) as Settings;
        const f = row.positionSizePct / 100;
        const feeLev = (settings.feePct / 100) * settings.leverage;
        let balance = row.balance;
        if (row.compounding === 1) balance *= 1 - f * feeLev;
        else balance -= f * row.initialCapital * feeLev;
        const pos = parseStoredPosition(row.positionJson);
        // Directional positions ("long"/"short", or a legacy numeric
        // side) are closed with a recorded trade; family markers
        // ("grid"/"basis") carry no single directional trade to close.
        const dir = pos ? drySideDirection(pos.side) : 0;
        const trades = JSON.parse(row.tradesJson) as DryTrade[];
        if (pos && dir !== 0) {
          trades.push({
            entryTime: pos.entryTime,
            exitTime: Date.now(),
            side: dir > 0 ? "long" : "short",
            entryPrice: pos.entryPrice,
            exitPrice: row.lastPrice,
            pnlPct:
              pos.entryBalance && pos.entryBalance > 0
                ? balance / pos.entryBalance - 1
                : 0,
            pnlUsd: balance - (pos.entryBalance ?? balance),
            exitReason: "dihentikan user",
            open: false,
          });
        }
        const evaluations = JSON.parse(row.evaluationsJson) as DryEval[];
        evaluations.push({
          t: Date.now(),
          candleT: row.lastCandleT,
          price: row.lastPrice,
          signal: 0,
          action: "Run dihentikan user",
          reason:
            dir !== 0
              ? "Posisi terbuka ditutup simulasi pada harga evaluasi terakhir, fee sisi keluar dikenakan."
              : "Run dihentikan tanpa posisi terbuka.",
          balance,
        });
        await saveDryRow(ctx, row.id, {
          status: "stopped",
          balance,
          tradesJson: JSON.stringify(trades),
          evaluationsJson: JSON.stringify(evaluations.slice(-120)),
          positionJson: "",
        });
      } else {
        await saveDryRow(ctx, row.id, { status: "stopped" });
      }
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    },
  }),

  resumeDryRun: defineAction({
    description:
      "Resumes a stopped dry run and immediately catches up its evaluations over the closed candles that arrived while it was stopped (marked as a catch-up in the audit log). Virtual money only.",
    request: z.object({ runId: z.number().int().positive() }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<Snapshot> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.dryrunRuns)
        .where(eq(schema.dryrunRuns.id, args.runId));
      const row = rows[0];
      if (!row) throw new Error("Dry run tidak ditemukan.");
      await saveDryRow(ctx, row.id, { status: "running" });
      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const fresh = { ...row, status: "running" };
      try {
        await evaluateDryRun(ctx, fresh, fetchCsv, false);
      } catch {
        // stays running; next scheduled refresh retries
      }
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    },
  }),

  resetDryRun: defineAction({
    description:
      "Resets one dry run: the previous result summary (final balance, trade count, evaluation count, reset time) is archived into the run's state, the virtual wallet returns to its initial capital, trades/evaluations/equity are cleared, the run is marked running, and a fresh first evaluation runs on the last closed candle. Virtual money only.",
    request: z.object({ runId: z.number().int().positive() }),
    response: snapshotShape,
    privileged: [privileged.fetchKlineCsv],
    async handler(ctx, args): Promise<Snapshot> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.dryrunRuns)
        .where(eq(schema.dryrunRuns.id, args.runId));
      const row = rows[0];
      if (!row) throw new Error("Dry run tidak ditemukan.");
      const state = JSON.parse(row.stateJson || "{}") as {
        archived?: unknown[];
        startCandleT?: number;
      };
      const archived = [
        ...(state.archived ?? []),
        {
          resetAt: Date.now(),
          finalBalance: row.balance,
          trades: (JSON.parse(row.tradesJson) as DryTrade[]).length,
          evalCount: row.evalCount,
        },
      ];
      const fetchCsv: FetchCsv = async (url) => {
        const res = await ctx.executePrivileged(privileged.fetchKlineCsv, {
          url,
        });
        return res.csv;
      };
      const coin = coinOf(row.coin);
      const tf = row.timeframe as Timeframe;
      const { candles } = await fetchCandles(tf, fetchCsv, coin);
      const intervalMs = DAY_MS / TIMEFRAME_META[tf].candlesPerDay;
      const closed = candles.filter((c) => c.t + intervalMs <= Date.now());
      const startCandleT = closed[closed.length - 1]?.t ?? 0;
      await saveDryRow(ctx, row.id, {
        status: "running",
        balance: row.initialCapital,
        lastCandleT: 0,
        lastPrice: 0,
        evalCount: 0,
        positionJson: "",
        tradesJson: "[]",
        evaluationsJson: "[]",
        equityCurveJson: "[]",
        stateJson: JSON.stringify({ entriesByDay: {}, startCandleT, archived }),
      });
      const freshRows = await db
        .select()
        .from(schema.dryrunRuns)
        .where(eq(schema.dryrunRuns.id, args.runId));
      const fresh = freshRows[0];
      if (fresh) await evaluateDryRun(ctx, fresh, fetchCsv, true);
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    },
  }),

  deleteDryRun: defineAction({
    description: "Deletes one dry run and all of its stored virtual-wallet history. Virtual money only; no other data is touched.",
    request: z.object({ runId: z.number().int().positive() }),
    response: snapshotShape,
    async handler(ctx, args): Promise<Snapshot> {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.dryrunRuns)
        .where(eq(schema.dryrunRuns.id, args.runId));
      ctx.invalidateQueries();
      return loadSnapshot(ctx);
    },
  }),

} satisfies ActionsModule;
