import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type Snapshot = ApiResponse<typeof api, "getLatest">;
type ResultRow = Snapshot["results"][number];
type RunInfo = NonNullable<Snapshot["run"]>;
type ExitInfo = ResultRow["exit"];
type TradesData = ApiResponse<typeof api, "getTrades">;
type WideData = ApiResponse<typeof api, "getWideLatest">;
type WideRunInfo = NonNullable<WideData["run"]>;
type WideRow = WideData["top"][number];
type WideCategoryData = ApiResponse<typeof api, "getWideCategory">;
type TradeMode = "search" | "selective" | "grid" | "basis" | "wide";

const MODULE_LABELS: Record<string, string> = {
  ema: "EMA",
  rsi: "RSI",
  macd: "MACD",
  bollinger: "Bollinger",
  stochastic: "Stochastic",
  adx: "ADX",
  atr: "ATR",
  volume: "Volume",
  supertrend: "Supertrend",
};

const MODULE_DESCRIPTIONS: Record<string, string> = {
  ema: "Tren: EMA cepat vs EMA lambat, dikonfirmasi harga terhadap EMA tren.",
  rsi: "RSI mean-reversion: long saat oversold, short saat overbought.",
  macd: "MACD di atas/di bawah garis sinyalnya.",
  bollinger: "Bollinger mean-reversion: long di pita bawah, short di pita atas.",
  stochastic: "Stochastic: %K memotong %D keluar dari zona ekstrem.",
  adx: "ADX di atas ambang dengan arah +DI/−DI (kekuatan tren).",
  atr: "Breakout volatilitas ATR di sekitar rata-rata 20 hari.",
  volume: "Arah harga pada hari bervolume di atas kelipatan rata-rata 20 hari.",
  supertrend: "Arah Supertrend.",
};

// Parameter summary per module:variant — mirrors the server catalog.
const VARIANT_PARAMS: Record<string, Record<string, string>> = {
  ema: { std: "20/50 · tren 200", fast: "10/30 · tren 100", slow: "30/100 · tren 200" },
  rsi: { std: "14 · 35/65", strict: "14 · 30/70", fast: "7 · 30/70" },
  macd: { std: "12/26/9", fast: "8/21/5", slow: "19/39/9" },
  bollinger: { std: "20 · 2,0σ", tight: "20 · 1,5σ", wide: "20 · 2,5σ" },
  stochastic: { std: "14/3 · 30/70", fast: "9/3 · 20/80", slow: "21/5 · 30/70" },
  adx: { std: "14 · ADX>25", sensitive: "14 · ADX>20", strict: "14 · ADX>30" },
  atr: { std: "14 · 1,0×ATR", wide: "14 · 1,5×ATR", fast: "10 · 1,0×ATR" },
  volume: { std: ">1,2× rata-rata 20", loose: ">1,1× rata-rata 20", strict: ">1,5× rata-rata 20" },
  supertrend: { std: "10 · 3,0×", fast: "7 · 2,0×", slow: "14 · 3,5×" },
};

const VARIANT_NAMES: Record<string, string> = {
  std: "standar",
  fast: "cepat",
  slow: "lambat",
  strict: "ketat",
  tight: "sempit",
  wide: "lebar",
  sensitive: "sensitif",
  loose: "longgar",
};

// Pencarian Luas grid variant ids encode their own parameters
// (e.g. MACD "f5s35g9" = fast 5 / slow 35 / signal 9). Decode them
// into the same display shape the legacy catalog uses.
function decodeGridVariant(moduleId: string, variantId: string): string | null {
  const dec = (x: string) => x.replace(".", ",");
  let m: RegExpMatchArray | null;
  switch (moduleId) {
    case "ema":
      m = variantId.match(/^f(\d+)s(\d+)$/);
      return m ? `EMA ${m[1]}/${m[2]}` : null;
    case "rsi":
      m = variantId.match(/^p(\d+)t(\d+)$/);
      return m ? `${m[1]} · ${m[2]}/${100 - Number(m[2])}` : null;
    case "macd":
      m = variantId.match(/^f(\d+)s(\d+)g(\d+)$/);
      return m ? `${m[1]}/${m[2]}/${m[3]}` : null;
    case "bollinger":
      m = variantId.match(/^p(\d+)d(\d+)([rb])$/);
      return m
        ? `${m[1]} · ${dec(String(Number(m[2]) / 10))}σ · ${m[3] === "r" ? "reversi" : "breakout"}`
        : null;
    case "stochastic":
      m = variantId.match(/^k(\d+)d(\d+)t(\d+)$/);
      return m ? `%K ${m[1]} · %D ${m[2]} · ${m[3]}/${100 - Number(m[3])}` : null;
    case "adx":
      m = variantId.match(/^p(\d+)t(\d+)$/);
      return m ? `${m[1]} · ADX>${m[2]}` : null;
    case "atr":
      m = variantId.match(/^p(\d+)m(\d+)$/);
      return m ? `${m[1]} · ${dec(String(Number(m[2]) / 10))}×ATR` : null;
    case "volume":
      m = variantId.match(/^p(\d+)m(\d+)$/);
      return m ? `SMA ${m[1]} · >${dec(String(Number(m[2]) / 10))}×` : null;
    case "supertrend":
      m = variantId.match(/^p(\d+)m(\d+)$/);
      return m ? `${m[1]} · ${m[2]}×` : null;
    default:
      return null;
  }
}

function variantParams(moduleId: string, variantId: string | undefined): string {
  if (!variantId) return "";
  return (
    VARIANT_PARAMS[moduleId]?.[variantId] ??
    decodeGridVariant(moduleId, variantId) ??
    variantId
  );
}

const YEARS = [2023, 2024, 2025, 2026] as const;

// Indonesian number format for percentages: dot thousands separator,
// comma decimal — "+4.921,2%", "−37,9%".
function fmtPctNumber(v: number, digits = 1): string {
  const fixed = (v * 100).toFixed(digits);
  const neg = fixed.startsWith("-");
  const body = neg ? fixed.slice(1) : fixed;
  const [int = "0", dec] = body.split(".");
  const intFmt = Number(int).toLocaleString("id-ID");
  return `${neg ? "-" : ""}${intFmt}${dec ? `,${dec}` : ""}`;
}

function pct(v: number, digits = 1): string {
  const sign = v > 0 ? "+" : "";
  return `${sign}${fmtPctNumber(v, digits)}%`;
}

function pctPlain(v: number, digits = 1): string {
  return `${fmtPctNumber(v, digits)}%`;
}

// Two-decimal plain number with Indonesian comma: 1.97 → "1,97".
function num2(v: number): string {
  return v.toFixed(2).replace(".", ",");
}

function fmtPctVal(v: number): string {
  // Indonesian decimal comma: 0.5 → "0,5", 20 → "20".
  return String(v).replace(".", ",");
}

function fmtNum(v: number): string {
  return v.toLocaleString("id-ID");
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Asset prices span 0,00000373 (PEPE) to tens of thousands (BTC):
// significant digits keep both readable in Indonesian format.
function fmtPrice(v: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumSignificantDigits: 6,
  }).format(v);
}

function fmtDateTime(t: number, withTime: boolean): string {
  const d = new Date(t);
  const date = d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  if (!withTime) return date;
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${date} ${hh}.${mm}`;
}

function fmtDuration(ms: number): string {
  const mins = Math.max(0, Math.round(ms / 60000));
  if (mins < 60) return `${mins} mnt`;
  const hours = Math.floor(mins / 60);
  if (hours < 24)
    return `${hours} jam${mins % 60 ? ` ${mins % 60} mnt` : ""}`;
  const days = Math.floor(hours / 24);
  return `${days} hari${hours % 24 ? ` ${hours % 24} jam` : ""}`;
}

const SIDE_LABELS: Record<string, string> = {
  long: "Long",
  short: "Short",
  lot: "Lot grid",
  basis: "Basis (netral)",
};

const EXIT_REASON_LABELS: Record<string, string> = {
  tp: "TP tercapai",
  sl: "SL kena",
  signal: "Sinyal berbalik",
  flat: "Keluar ke datar",
  indicator: "Indikator exit",
  grid: "Lot terjual satu tingkat",
  funding: "Funding menipis",
  maxhold: "Batas tahan tercapai",
  trailing: "Trailing stop",
  atrstop: "Stop ATR",
  end: "Akhir data",
};

function pnlClass(v: number): string {
  return v > 0
    ? "text-[var(--pos)]"
    : v < 0
      ? "text-[var(--neg)]"
      : "text-[var(--dim)]";
}

type CoinId = "SOL" | "ETH" | "BTC" | "DOGE" | "XRP" | "PEPE" | "SUI" | "NEAR" | "TRX" | "XAUUSD" | "HYPE";

const COINS: { id: CoinId; fullName: string; lateLaunch: boolean; launchLabel?: string; launchNote?: string; gold?: boolean; noCoinbase?: boolean; hyperliquid?: boolean }[] = [
  { id: "SOL", fullName: "Solana", lateLaunch: false },
  { id: "ETH", fullName: "Ethereum", lateLaunch: false },
  { id: "BTC", fullName: "Bitcoin", lateLaunch: false },
  { id: "DOGE", fullName: "Dogecoin", lateLaunch: false },
  { id: "XRP", fullName: "XRP", lateLaunch: false },
  { id: "PEPE", fullName: "Pepe", lateLaunch: true, launchLabel: "Mei 2023", launchNote: "Tahun 2023 untuk koin ini hanya mencakup Mei–Desember karena koinnya baru listing Mei 2023." },
  { id: "SUI", fullName: "Sui", lateLaunch: true, launchLabel: "Mei 2023", launchNote: "Tahun 2023 untuk koin ini hanya mencakup Mei–Desember karena koinnya baru listing Mei 2023." },
  { id: "NEAR", fullName: "NEAR Protocol", lateLaunch: false },
  { id: "TRX", fullName: "TRON", lateLaunch: false, noCoinbase: true },
  { id: "XAUUSD", fullName: "Emas", lateLaunch: false, gold: true },
  { id: "HYPE", fullName: "Hyperliquid", lateLaunch: true, launchLabel: "Desember 2024", launchNote: "Token ini baru meluncur Desember 2024, tidak ada data tahun 2023 sama sekali, dan 2024 hanya bulan Desember.", hyperliquid: true },
];

function isCoinId(v: string | undefined): v is CoinId {
  return !!v && COINS.some((c) => c.id === v);
}

function coinOfRun(run: RunInfo | null): CoinId {
  const c = run?.settings.coin ?? run?.search?.coin;
  return isCoinId(c) ? c : "SOL";
}

function coinMeta(id: CoinId) {
  return (
    COINS.find((c) => c.id === id) ?? {
      id: "SOL" as CoinId,
      fullName: "Solana",
      lateLaunch: false,
    }
  );
}

type Timeframe = "15m" | "1h" | "1d";

const TIMEFRAME_OPTIONS: { id: Timeframe; label: string }[] = [
  { id: "15m", label: "15 menit" },
  { id: "1h", label: "1 jam" },
  { id: "1d", label: "Harian" },
];

function timeframeOf(run: RunInfo | null): Timeframe {
  const tf = run?.settings.timeframe ?? run?.search?.timeframe;
  return tf === "15m" || tf === "1h" || tf === "1d" ? tf : "1d";
}

function tfLabel(tf: string): string {
  return tf === "15m"
    ? "15 menit"
    : tf === "1h"
      ? "1 jam"
      : "harian";
}

function windowDaysOf(run: RunInfo): number {
  const ms =
    new Date(run.lastDate).getTime() - new Date(run.firstDate).getTime();
  return Math.max(ms / 86_400_000, 1);
}

function tradesPerDay(run: RunInfo, trades: number): string {
  const perDay = trades / windowDaysOf(run);
  return perDay >= 10
    ? perDay.toFixed(0)
    : perDay >= 1
      ? perDay.toFixed(1).replace(".", ",")
      : perDay.toFixed(2).replace(".", ",");
}

// Human-readable configuration name, e.g.
// "RSI ketat + MACD cepat" / "Keluar: ikuti sinyal + TP +20% · SL −10%".
// The raw combo key is only shown inside folded details.
function entryName(
  modules: string[],
  variants?: Record<string, string>,
): string {
  return modules
    .map((m) => {
      const v = variants?.[m];
      const vn = v && v !== "std" ? VARIANT_NAMES[v] : undefined;
      return `${MODULE_LABELS[m] ?? m}${vn ? ` ${vn}` : ""}`;
    })
    .join(" + ");
}

function exitName(exit: ExitInfo): string {
  return exit.label;
}

function paramDetail(
  modules: string[],
  variants?: Record<string, string>,
): string {
  return modules
    .map((m) => {
      const v = variants?.[m];
      const params = variantParams(m, v);
      // Legacy variants carry a name (standar/cepat/…); grid variant
      // ids ARE the parameters, so they show without a name prefix.
      const name = !v || v === "std" ? "standar" : VARIANT_NAMES[v];
      return name
        ? `${MODULE_LABELS[m] ?? m} ${name} (${params})`
        : `${MODULE_LABELS[m] ?? m} (${params})`;
    })
    .join(" · ");
}

function moduleCondition(
  m: string,
  v: string | undefined,
  dir: "long" | "short",
): string {
  const p = variantParams(m, v);
  const label = `${MODULE_LABELS[m] ?? m}${p ? ` (${p})` : ""}`;
  const isLong = dir === "long";
  switch (m) {
    case "ema":
      return isLong
        ? `${label}: EMA cepat di atas EMA lambat & harga di atas EMA tren`
        : `${label}: EMA cepat di bawah EMA lambat & harga di bawah EMA tren`;
    case "rsi":
      return isLong
        ? `${label}: RSI di zona jenuh jual (oversold)`
        : `${label}: RSI di zona jenuh beli (overbought)`;
    case "macd":
      return isLong
        ? `${label}: garis MACD di atas garis sinyal`
        : `${label}: garis MACD di bawah garis sinyal`;
    case "bollinger":
      return isLong
        ? `${label}: harga menyentuh/tembus pita bawah`
        : `${label}: harga menyentuh/tembus pita atas`;
    case "stochastic":
      return isLong
        ? `${label}: %K memotong naik %D di zona rendah`
        : `${label}: %K memotong turun %D di zona tinggi`;
    case "adx":
      return isLong
        ? `${label}: ADX kuat & +DI di atas -DI`
        : `${label}: ADX kuat & -DI di atas +DI`;
    case "atr":
      return isLong
        ? `${label}: breakout volatilitas ke atas`
        : `${label}: breakout volatilitas ke bawah`;
    case "volume":
      return isLong
        ? `${label}: candle naik dengan volume tinggi`
        : `${label}: candle turun dengan volume tinggi`;
    case "supertrend":
      return isLong
        ? `${label}: arah Supertrend naik (hijau)`
        : `${label}: arah Supertrend turun (merah)`;
    default:
      return `${label}: ${MODULE_DESCRIPTIONS[m] ?? m}`;
  }
}

function entryRuleSummary(
  modules: string[],
  variants: Record<string, string> | undefined,
  dir: "long" | "short",
): string {
  const prefix =
    modules.length > 1
      ? `Mayoritas dari ${modules.length} indikator sepakat: `
      : "";
  return (
    prefix +
    modules.map((m) => moduleCondition(m, variants?.[m], dir)).join(" · ")
  );
}

function exitRuleSummary(exit: ExitInfo): string {
  const tpsl =
    exit.tpPct != null && exit.slPct != null
      ? ` atau lebih awal jika menyentuh TP +${exit.tpPct}% / SL -${exit.slPct}%`
      : "";
  if (exit.mode === "flip") {
    return `Tutup posisi dan langsung balik arah saat sinyal indikator berbalik berlawanan${tpsl}.`;
  }
  if (exit.mode === "flat") {
    return `Tutup posisi (tunggu sinyal baru) saat sinyal indikator berbalik berlawanan${tpsl}.`;
  }
  if (exit.mode === "indicator") {
    const ind = MODULE_LABELS[exit.indicator ?? ""] ?? exit.indicator ?? "indikator keluar";
    return `Tahan posisi sampai indikator ${ind} memberi sinyal berlawanan arah${tpsl}.`;
  }
  if (exit.mode === "trailing") {
    const dist = exit.trailDistPct ?? exit.slPct ?? 0;
    const act = exit.trailActPct != null ? ` setelah untung +${exit.trailActPct}%` : "";
    return `Tutup posisi jika harga berbalik ${dist}% dari titik terbaik${act}, atau saat sinyal indikator berbalik${tpsl}.`;
  }
  if (exit.mode === "maxhold") {
    return `Tutup posisi maksimal setelah ${exit.maxHoldDays ?? "?"} hari, atau saat sinyal indikator berbalik${tpsl}.`;
  }
  if (exit.mode === "atrstop") {
    return `Tutup posisi jika harga bergerak berlawanan ${exit.atrStopMult ?? "?"}x ATR, atau saat sinyal indikator berbalik${tpsl}.`;
  }
  return exit.label;
}

type YearRets = {
  ret2023: number;
  ret2024: number;
  ret2025: number;
  ret2026: number;
};

// Compact per-year line used inside tables: "2023 +12,0% · 2024 −3,1% · …"
function YearLine({
  row,
  yearsList,
}: {
  row: YearRets;
  yearsList?: number[];
}) {
  const vals = [row.ret2023, row.ret2024, row.ret2025, row.ret2026];
  return (
    <span className="font-num text-xs">
      {YEARS.map((y, i) => {
        const has = !yearsList || yearsList.includes(y);
        const v = vals[i] ?? 0;
        return (
          <span key={y}>
            {i > 0 && <span className="text-[var(--dim)]"> · </span>}
            <span className="text-[var(--dim)]">{y} </span>
            {has ? (
              <span className={pnlClass(v)}>{pct(v)}</span>
            ) : (
              <span className="text-[var(--dim)]">-</span>
            )}
          </span>
        );
      })}
    </span>
  );
}

// Short snapshot tag: asset - timeframe - run date. The full
// explanation of every number lives in the Info panel.
function SnapshotLabel({ children }: { children: ReactNode }) {
  return (
    <p className="border-b border-[var(--border)] pb-2 text-xs text-[var(--dim)]">
      {children}
    </p>
  );
}

// Small stat grid used for headline numbers of a result block.
function StatGrid({
  cells,
}: {
  cells: { label: string; value: ReactNode; sub?: string }[];
}) {
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {cells.map((c) => (
        <div key={c.label}>
          <dt className="text-xs text-[var(--dim)]">{c.label}</dt>
          <dd className="font-num text-lg font-semibold leading-tight">{c.value}</dd>
          {c.sub && (
            <dd className="font-num text-xs text-[var(--dim)]">{c.sub}</dd>
          )}
        </div>
      ))}
    </dl>
  );
}

// Equity-curve fill: emerald fading 12% -> 0% under the main line.
// The line itself never glows (spec §6.5); the fill is a plain
// two-stop alpha fade, not a coloured gradient.
function EmeraldFill({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.12} />
        <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
      </linearGradient>
    </defs>
  );
}

const CHART_TOOLTIP_STYLE = {
  background: "var(--surface2)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--text)",
} as const;

function CurveChart({
  winnerCurve,
  benchmarkCurve,
  winnerLabel,
  benchLabel,
}: {
  winnerCurve: { t: number; v: number }[];
  benchmarkCurve: { t: number; v: number }[];
  winnerLabel: string;
  benchLabel: string;
}) {
  const fillId = useId().replace(/:/g, "");
  const data = useMemo(() => {
    const bench = new Map(benchmarkCurve.map((p) => [p.t, p.v]));
    return winnerCurve.map((p) => ({
      t: p.t,
      winner: p.v,
      bench: bench.get(p.t) ?? null,
    }));
  }, [winnerCurve, benchmarkCurve]);
  return (
    <div className="h-52 w-full rounded-xl bg-[var(--inset)] px-1 py-1 sm:h-64">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <EmeraldFill id={fillId} />
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis
            dataKey="t"
            tickFormatter={(t: number) =>
              new Date(t).toLocaleDateString("id-ID", {
                month: "short",
                year: "2-digit",
              })
            }
            tick={{ fontSize: 11, fill: "var(--faint)" }}
            minTickGap={48}
          />
          <YAxis
            tickFormatter={(v: number) => `${v.toFixed(1)}×`}
            tick={{ fontSize: 11, fill: "var(--faint)" }}
            width={44}
            domain={["auto", "auto"]}
          />
          <Tooltip
            formatter={(value: number | string, name: string) => [
              `${Number(value).toFixed(2)}×`,
              name === "winner" ? winnerLabel : benchLabel,
            ]}
            labelFormatter={(t: number) => fmtDate(new Date(t).toISOString())}
            contentStyle={CHART_TOOLTIP_STYLE}
          />
          <Area
            type="monotone"
            dataKey="winner"
            stroke="var(--accent)"
            strokeWidth={2}
            fill={`url(#${fillId})`}
            dot={false}
            connectNulls
          />
          <Line
            type="monotone"
            dataKey="bench"
            stroke="var(--bench)"
            strokeWidth={1.5}
            strokeDasharray="5 4"
            dot={false}
            connectNulls
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function ChartLegend({
  winnerLabel,
  benchLabel,
}: {
  winnerLabel: string;
  benchLabel: string;
}) {
  return (
    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--dim)]">
      <span>
        <span className="mr-1 inline-block h-0.5 w-4 align-middle bg-[var(--accent)]" />
        {winnerLabel}
      </span>
      <span>
        <span className="mr-1 inline-block h-0.5 w-4 align-middle bg-[var(--bench)]" />
        {benchLabel}
      </span>
    </div>
  );
}

type SortKey = "apr" | "totalReturn" | "winRate" | "maxDrawdown" | "sharpe";

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "apr", label: "APR" },
  { key: "totalReturn", label: "Total" },
  { key: "winRate", label: "Win rate" },
  { key: "maxDrawdown", label: "Max DD terkecil" },
  { key: "sharpe", label: "Sharpe" },
];

const thCls =
  "px-2 py-2.5 text-left text-xs font-semibold whitespace-nowrap";
const tdCls = "px-2 py-2 align-top";

// History-trade table only: tighter cells on phones so all seven
// always-visible columns fit the panel width with no horizontal
// scroll (the theme brief forbids it without exception). Desktop
// falls back to the standard cell metrics. Dates stack day–month /
// year (/ time) on separate lines in this table (see TradeHistory)
// for the same reason — every part of the timestamp still shows.
const thClsHist =
  "px-0.5 py-2 text-left text-[11px] leading-tight font-semibold sm:px-2 sm:py-2.5 sm:text-xs";
const tdClsHist = "px-0.5 py-2 align-top text-xs sm:px-2 sm:text-sm";
// Price cells run one step smaller on phones: a 6-significant-digit
// price (PEPE-scale, e.g. 0,00000373) is the widest content in the
// table and must still fit without scrolling.
const tdClsHistPrice =
  "px-0.5 py-2 align-top text-[11px] sm:px-2 sm:text-sm";

function fmtTimeOnly(t: number): string {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}

function fmtDayMonth(t: number): string {
  return new Date(t).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

function fmtYear(t: number): string {
  return String(new Date(t).getFullYear());
}

const TRADES_PAGE = 50;

// Individual trade history of one stored configuration. The list is
// not stored: opening it asks the server to replay that exact
// configuration on its original candle window and record every
// trade. Shown chronologically, 50 at a time.
function TradeHistory({
  mode,
  configKey,
  timeframe,
  coin,
}: {
  mode: TradeMode;
  configKey: string;
  timeframe: string;
  coin?: CoinId;
}) {
  const [open, setOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(TRADES_PAGE);
  const query = useQuery({
    queryKey: ["trade-history", mode, configKey, coin ?? "", timeframe],
    queryFn: () =>
      api.getTrades({
        mode,
        key: configKey,
        ...(coin ? { coin } : {}),
        ...(timeframe === "15m" || timeframe === "1h" || timeframe === "1d"
          ? { timeframe }
          : {}),
      }),
    enabled: open,
  });
  const data: TradesData | undefined = query.data;
  const withTime = timeframe !== "1d";
  const visible = data ? data.trades.slice(0, visibleCount) : [];
  const openTrade = data?.trades.find((t) => t.open);

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm font-medium"
      >
        {open ? "Tutup history" : "History trade"}
      </button>
      {open && (
        <div className="mt-3">
          {query.isPending && (
            <p className="text-sm text-[var(--dim)]" role="status">
              Memuat history…
            </p>
          )}
          {query.isError && (
            <div>
              <p className="text-sm text-[var(--neg)]">
                History trade gagal disusun:{" "}
                {query.error instanceof Error
                  ? query.error.message
                  : "terjadi kesalahan."}
              </p>
              <button
                type="button"
                onClick={() => query.refetch()}
                className="mt-2 rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm font-medium"
              >
                Coba lagi
              </button>
            </div>
          )}
          {data && data.trades.length === 0 && (
            <p className="text-sm text-[var(--dim)]">
              Tidak ada trade.
            </p>
          )}
          {data && data.trades.length > 0 && (
            <>
              <p className="text-sm">
                <span className="font-num font-medium">
                  {fmtNum(data.totalTrades)} trade
                </span>{" "}
                · {fmtNum(data.wins)} menang · {fmtNum(data.losses)}{" "}
                kalah · win rate{" "}
                <span className="font-num font-medium">
                  {pctPlain(data.winRate)}
                </span>
                {data.matchesStored
                  ? ", sesuai ringkasan."
                  : `, replay berbeda dari ringkasan (${fmtNum(data.storedTrades)} trade, win rate ${pctPlain(data.storedWinRate)}).`}
              </p>
              {data.fromCache && (
                <p className="mt-1 text-xs text-[var(--dim)]">
                  Dari hasil tersimpan, tidak dihitung ulang.
                </p>
              )}
              {openTrade && (
                <p className="mt-1 text-sm text-[var(--dim)]">
                  Trade terakhir masih terbuka, belum final.
                </p>
              )}
              <div className="mt-2 max-h-[70vh] overflow-auto rounded-xl border border-[var(--border)]">
                <table className="ledger-table text-sm">
                  <thead>
                    <tr>
                      <th scope="col" className={thClsHist}>No</th>
                      <th scope="col" className={thClsHist}>Masuk</th>
                      <th scope="col" className={thClsHist}>Keluar</th>
                      <th scope="col" className={thClsHist}>Arah</th>
                      <th scope="col" className={`${thClsHist} text-right`}>
                        Harga masuk
                      </th>
                      <th scope="col" className={`${thClsHist} text-right`}>
                        Harga keluar
                      </th>
                      <th scope="col" className={`${thClsHist} text-right`}>
                        Hasil
                      </th>
                      <th
                        scope="col"
                        className={`${thClsHist} hidden text-right sm:table-cell`}
                      >
                        Kumulatif
                      </th>
                      <th
                        scope="col"
                        className={`${thClsHist} hidden text-right md:table-cell`}
                      >
                        Durasi
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((t, i) => (
                      <tr
                        key={`${t.entryTime}-${i}`}
                        className="border-b border-[var(--border)] last:border-b-0"
                      >
                        <td className={`${tdClsHist} font-num text-[var(--dim)]`}>
                          {i + 1}
                        </td>
                        <td className={`${tdClsHist} font-num`}>
                          <span className="block whitespace-nowrap">
                            {fmtDayMonth(t.entryTime)}
                          </span>
                          <span className="block whitespace-nowrap text-[var(--dim)]">
                            {fmtYear(t.entryTime)}
                          </span>
                          {withTime && (
                            <span className="block whitespace-nowrap text-[var(--dim)]">
                              {fmtTimeOnly(t.entryTime)}
                            </span>
                          )}
                        </td>
                        <td className={tdClsHist}>
                          <span className="font-num block whitespace-nowrap">
                            {fmtDayMonth(t.exitTime)}
                          </span>
                          <span className="font-num block whitespace-nowrap text-[var(--dim)]">
                            {fmtYear(t.exitTime)}
                          </span>
                          {withTime && (
                            <span className="font-num block whitespace-nowrap text-[var(--dim)]">
                              {fmtTimeOnly(t.exitTime)}
                            </span>
                          )}
                          <span className="block text-xs text-[var(--dim)]">
                            {t.open
                              ? "masih terbuka"
                              : (EXIT_REASON_LABELS[t.exitReason] ??
                                t.exitReason)}
                          </span>
                        </td>
                        <td className={tdClsHist}>
                          <span
                            className={
                              t.side === "long"
                                ? "font-medium text-[var(--pos)]"
                                : t.side === "short"
                                  ? "font-medium text-[var(--neg)]"
                                  : "font-medium"
                            }
                          >
                            {SIDE_LABELS[t.side] ?? t.side}
                          </span>
                        </td>
                        <td className={`${tdClsHistPrice} text-right font-num whitespace-nowrap`}>
                          {fmtPrice(t.entryPrice)}
                        </td>
                        <td className={`${tdClsHistPrice} text-right font-num whitespace-nowrap`}>
                          {fmtPrice(t.exitPrice)}
                        </td>
                        <td
                          className={`${tdClsHist} text-right font-num font-medium whitespace-nowrap ${pnlClass(t.pnlPct)}`}
                        >
                          {pct(t.pnlPct)}
                        </td>
                        <td
                          className={`${tdClsHist} hidden text-right font-num whitespace-nowrap sm:table-cell ${pnlClass(t.cumPct)}`}
                        >
                          {pct(t.cumPct)}
                        </td>
                        <td
                          className={`${tdClsHist} hidden text-right font-num whitespace-nowrap text-[var(--dim)] md:table-cell`}
                        >
                          {fmtDuration(t.exitTime - t.entryTime)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {visibleCount < data.trades.length && (
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount(visibleCount + TRADES_PAGE)
                  }
                  className="mt-3 w-full rounded-md border border-[var(--border)] bg-[var(--surface2)] px-4 py-2.5 text-sm font-medium"
                >
                  Tampilkan lebih banyak ({fmtNum(visible.length)}/
                  {fmtNum(data.trades.length)})
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------- Demo mode
// A read-only playback of a stored configuration's trades: pick a
// configuration, a starting capital in USD, and a period; the demo
// replays that configuration (the same getTrades replay the history
// panels use), keeps only trades entered inside the period, compounds
// the capital trade by trade, and animates the resulting balance curve
// with standard player controls. Nothing is computed server-side beyond
// the existing replay, and nothing is stored. The picker offers every
// stored family the replay supports: the search snapshot's top 10,
// selective's top 5, the grid/basis winners, and the Pencarian Luas
// per-category winners of the latest FINISHED wide run.

type DemoOption = {
  id: string;
  mode: TradeMode;
  configKey: string;
  label: string;
  coin: CoinId;
  timeframe: Timeframe;
  withTime: boolean;
  benchmarkCurve: { t: number; v: number }[];
  firstDate: string;
  lastDate: string;
};

type DemoPoint = {
  t: number;
  saldo: number;
  // The same moment on the plain 100% curve (no money management),
  // drawn as a thin comparison line whenever money management is on.
  full: number;
  bench: number | null;
  masukVal: number | null;
  tradesDone: number;
  tradeIdx?: number;
};

function fmtUsd(v: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(v);
}

function fmtUsdAxis(v: number): string {
  return `$${new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(v)}`;
}

// Indonesian-typed amounts: "1.000" and "1000" both mean 1000,
// "10.000,50" means 10000.50.
function parseCapital(text: string): number | null {
  const cleaned = text
    .replace(/\./g, "")
    .replace(",", ".")
    .replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const v = Number(cleaned);
  return Number.isFinite(v) && v > 0 ? v : null;
}

const DEMO_SPEEDS = [0.5, 1, 2, 4, 8];
const DEMO_QUICK_CAPITAL = [100, 500, 1000, 5000, 10000];
const DEMO_POS_SIZES = [0.1, 0.25, 0.5, 0.75, 1];
const DEMO_YEARS = ["2023", "2024", "2025", "2026"];

function DemoMode({ data: _data }: { data: Snapshot | undefined }) {
  const top3Query = useQuery({
    queryKey: ["top3"],
    queryFn: () => api.getTop3({}),
  });
  const options = useMemo<DemoOption[]>(() => {
    const out: DemoOption[] = [];
    for (const g of top3Query.data?.groups ?? []) {
      const srcLabel = g.source === "search" ? "Pencarian" : "Pencarian Luas";
      g.items.forEach((item, i) => {
        out.push({
          id: `${g.source}:${g.coin}:${g.timeframe}:${item.comboKey}`,
          mode: g.source,
          configKey: item.comboKey,
          label: `${srcLabel} ${g.coin} · ${tfLabel(g.timeframe)}, #${i + 1} ${entryName(item.modules, item.variants)} · Keluar: ${item.exit.short} · APR ${pct(item.apr)}`,
          coin: g.coin,
          timeframe: g.timeframe,
          withTime: g.timeframe !== "1d",
          benchmarkCurve: g.benchmarkCurve,
          firstDate: g.firstDate,
          lastDate: g.lastDate,
        });
      });
    }
    return out;
  }, [top3Query.data]);

  const [selectedId, setSelectedId] = useState("");
  const option = options.find((o) => o.id === selectedId) ?? options[0];
  const [capitalText, setCapitalText] = useState("1000");
  const capital = parseCapital(capitalText);
  const [period, setPeriod] = useState("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  // Money management: a display-simulation layer over the stored
  // replay (the engine itself always trades 100% of equity). posSize
  // is the fraction of capital placed in each trade; compounding on
  // sizes positions from the running balance, off sizes them from
  // the starting capital. 100% + compounding on reproduces the plain
  // demo exactly.
  const [posSize, setPosSize] = useState(1);
  const [compounding, setCompounding] = useState(true);
  const fillId = useId().replace(/:/g, "");
  const [started, setStarted] = useState(false);
  const [session, setSession] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [pos, setPos] = useState(0);
  const posRef = useRef(0);
  const speedRef = useRef(1);
  const [selectedTradeIdx, setSelectedTradeIdx] = useState<number | null>(null);
  const [historyLimit, setHistoryLimit] = useState(50);
  const rowRefs = useRef<Map<number, HTMLTableRowElement>>(new Map());

  const selectTrade = (idx: number) => {
    setSelectedTradeIdx(idx);
    if (idx >= historyLimit) {
      setHistoryLimit(Math.ceil((idx + 1) / 50) * 50);
    }
    setTimeout(() => {
      rowRefs.current.get(idx)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 30);
  };

  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  // Switching configuration resets the demo to its setup state.
  const prevOptionId = useRef("");
  useEffect(() => {
    if (option && prevOptionId.current !== option.id) {
      prevOptionId.current = option.id;
      setPeriod("all");
      setCustomStart(option.firstDate);
      setCustomEnd(option.lastDate);
      setStarted(false);
      setPlaying(false);
      posRef.current = 0;
      setPos(0);
      setSelectedTradeIdx(null);
      setHistoryLimit(50);
    }
  }, [option]);

  const tradesQuery = useQuery({
    queryKey: ["demo-trades", option?.mode, option?.configKey, option?.coin, option?.timeframe],
    queryFn: async () => {
      if (!option)
        throw new Error("Tidak ada konfigurasi terpilih untuk demo.");
      return api.getTrades({
        mode: option.mode,
        key: option.configKey,
        coin: option.coin,
        timeframe: option.timeframe,
      });
    },
    enabled: started && !!option,
  });

  const bounds = useMemo(() => {
    if (!option) return null;
    const dayStart = (d: string) => Date.parse(`${d}T00:00:00Z`);
    const runStart = dayStart(option.firstDate);
    const runEnd = dayStart(option.lastDate) + 86_400_000;
    if (period === "all") return { start: runStart, end: runEnd };
    if (period === "custom") {
      const s = customStart ? dayStart(customStart) : runStart;
      const e = customEnd ? dayStart(customEnd) + 86_400_000 : runEnd;
      const start = Math.min(Math.max(s, runStart), runEnd - 1);
      const end = Math.min(Math.max(e, start + 1), runEnd);
      return { start, end };
    }
    const y = Number(period);
    return {
      start: Math.max(Date.UTC(y, 0, 1), runStart),
      end: Math.min(Date.UTC(y + 1, 0, 1), runEnd),
    };
  }, [option, period, customStart, customEnd]);

  const demo = useMemo(() => {
    const trades = tradesQuery.data?.trades;
    if (!trades || !option || !bounds || capital === null) return null;
    // Per-trade growth factor from the replay's own cumulative
    // equity (the history panel's "Kumulatif" column): the engines
    // charge the entry fee BEFORE recording entry equity, so the raw
    // per-trade pnlPct excludes that fee and compounding it directly
    // would overstate the balance by roughly one entry fee per trade.
    // (1 + cumPct n) / (1 + cumPct n−1) is the trade's true equity
    // growth, and compounding it lands exactly on the replay's final
    // equity — the demo, the history panel, and the summary agree.
    let prevCum = 0;
    const withFactor = trades.map((t) => {
      const factor =
        prevCum > -1 ? (1 + t.cumPct) / (1 + prevCum) : 1;
      prevCum = t.cumPct;
      return { t, factor };
    });
    const filtered = withFactor.filter(
      ({ t }) => t.entryTime >= bounds.start && t.entryTime < bounds.end,
    );
    if (filtered.length === 0)
      return { empty: true as const, totalInRun: trades.length };
    const bench = option.benchmarkCurve;
    const benchAt = (t: number): number | null => {
      if (bench.length === 0) return null;
      let v: number | null = null;
      for (const p of bench) {
        if (p.t <= t) v = p.v;
        else break;
      }
      return v ?? bench[0]?.v ?? null;
    };
    const first = filtered[0];
    if (!first) return { empty: true as const, totalInRun: trades.length };
    const base = benchAt(first.t.entryTime);
    const benchVal = (t: number): number | null => {
      if (base === null || base <= 0) return null;
      const v = benchAt(t);
      return v === null ? null : capital * (v / base);
    };
    // Two balances advance trade by trade over the same growth
    // factors: `full` is the plain demo (100% of equity in every
    // trade, compounding — exactly the engine's own equity path),
    // and `saldo` applies the money-management layer on top of it:
    //   compounding on:  saldo ×= 1 + f × (g − 1)  — each trade risks
    //     f × the running balance, the rest sits idle as cash;
    //   compounding off: saldo += f × modal awal × (g − 1) — the
    //     position size stays fixed at f × the starting capital and
    //     profit/loss accumulates as cash.
    // At f = 100% with compounding on the two are identical, so the
    // demo still lands exactly on the replay's final equity.
    const points: DemoPoint[] = [];
    let saldo = capital;
    let full = capital;
    points.push({
      t: first.t.entryTime,
      saldo,
      full,
      bench: benchVal(first.t.entryTime),
      masukVal: saldo,
      tradesDone: 0,
      tradeIdx: 0,
    });
    filtered.forEach(({ t: tr, factor }, i) => {
      const last = points[points.length - 1];
      if (last && tr.entryTime > last.t) {
        points.push({
          t: tr.entryTime,
          saldo,
          full,
          bench: benchVal(tr.entryTime),
          masukVal: saldo,
          tradesDone: i,
          tradeIdx: i,
        });
      } else if (last && last.masukVal === null) {
        last.masukVal = saldo;
        last.tradeIdx = i;
      }
      full = full * factor;
      saldo = compounding
        ? saldo * (1 + posSize * (factor - 1))
        : saldo + posSize * capital * (factor - 1);
      const lastE = points[points.length - 1];
      if (lastE && tr.exitTime <= lastE.t) {
        lastE.saldo = saldo;
        lastE.full = full;
        lastE.tradesDone = i + 1;
      } else {
        points.push({
          t: tr.exitTime,
          saldo,
          full,
          bench: benchVal(tr.exitTime),
          masukVal: null,
          tradesDone: i + 1,
        });
      }
    });
    let peak = capital;
    let maxDd = 0;
    let peakFull = capital;
    let maxDdFull = 0;
    for (const p of points) {
      if (p.saldo > peak) peak = p.saldo;
      if (peak > 0) {
        const dd = p.saldo / peak - 1;
        if (dd < maxDd) maxDd = dd;
      }
      if (p.full > peakFull) peakFull = p.full;
      if (peakFull > 0) {
        const dd = p.full / peakFull - 1;
        if (dd < maxDdFull) maxDdFull = dd;
      }
    }
    const lastPoint = points[points.length - 1];
    return {
      empty: false as const,
      points,
      trades: filtered.map((x) => x.t),
      totalTrades: filtered.length,
      finalSaldo: saldo,
      totalReturn: capital > 0 ? saldo / capital - 1 : 0,
      maxDd,
      fullFinalSaldo: full,
      fullTotalReturn: capital > 0 ? full / capital - 1 : 0,
      fullMaxDd: maxDdFull,
      mmActive: posSize < 1 || !compounding,
      benchFinal: lastPoint?.bench ?? null,
      hasBench: base !== null,
    };
  }, [tradesQuery.data, option, bounds, capital, posSize, compounding]);

  const points = demo && !demo.empty ? demo.points : [];
  const pointsLen = points.length;

  // (Re)start playback whenever a fresh demo is requested: a new
  // configuration/period, or the Putar button pressed again.
  const appliedKey = useRef("");
  useEffect(() => {
    if (!started || !demo || demo.empty || !option || !bounds) return;
    const key = `${option.id}|${session}|${bounds.start}|${bounds.end}`;
    if (appliedKey.current === key) return;
    appliedKey.current = key;
    if (reducedMotion) {
      posRef.current = demo.points.length - 1;
      setPos(demo.points.length - 1);
      setPlaying(false);
    } else {
      posRef.current = 0;
      setPos(0);
      setPlaying(true);
    }
  }, [started, demo, session, option, bounds, reducedMotion]);

  useEffect(() => {
    if (!playing || pointsLen < 2) return;
    let raf = 0;
    // The clock is taken from the rAF timestamps themselves (never
    // mixed with performance.now(), whose origin can differ), and a
    // single frame's step is clamped so a suspended tab cannot make
    // the playhead jump.
    let last: number | null = null;
    const BASE_MS = 9000;
    const step = (now: number) => {
      if (last === null) {
        last = now;
        raf = requestAnimationFrame(step);
        return;
      }
      const dt = Math.min(Math.max(now - last, 0), 250);
      last = now;
      const next =
        posRef.current + (dt / BASE_MS) * speedRef.current * (pointsLen - 1);
      if (next >= pointsLen - 1) {
        posRef.current = pointsLen - 1;
        setPos(pointsLen - 1);
        setPlaying(false);
        return;
      }
      posRef.current = Math.max(0, next);
      setPos(posRef.current);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, pointsLen]);

  if (top3Query.isPending) {
    return (
      <p role="status" className="text-sm text-[var(--dim)]">
        Memuat hasil tersimpan…
      </p>
    );
  }
  if (!option) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-5">
        <p className="text-sm font-medium">Belum ada hasil tersimpan.</p>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Jalankan Pencarian dulu.
        </p>
      </div>
    );
  }

  const visCount = Math.min(pointsLen, Math.floor(pos) + 1);
  const visible = points.slice(0, visCount);
  const current = visible[visible.length - 1];
  const finished = pointsLen > 0 && pos >= pointsLen - 1;
  const runningReturn =
    current && capital !== null && capital > 0
      ? current.saldo / capital - 1
      : 0;

  function handlePlay() {
    setStarted(true);
    setSession((s) => s + 1);
  }

  function handleToggle() {
    if (finished || pointsLen < 2) {
      posRef.current = 0;
      setPos(0);
      if (reducedMotion) {
        posRef.current = pointsLen - 1;
        setPos(pointsLen - 1);
        setPlaying(false);
      } else {
        setPlaying(true);
      }
      return;
    }
    setPlaying((p) => !p);
  }

  function handleRestart() {
    posRef.current = 0;
    setPos(0);
    if (reducedMotion) {
      posRef.current = pointsLen - 1;
      setPos(pointsLen - 1);
      setPlaying(false);
    } else {
      setPlaying(true);
    }
  }

  function handleScrub(v: number) {
    posRef.current = v;
    setPos(v);
    if (v >= pointsLen - 1) setPlaying(false);
  }

  return (
    <div>
      <p className="rounded-xl border border-[var(--border-strong)] px-3 py-2.5 text-sm font-medium">
        Putar ulang backtest · bukan prediksi
      </p>

      <div className="mt-4">
        <label htmlFor="demo-config" className="block text-sm font-medium">
          Konfigurasi
        </label>
        <select
          id="demo-config"
          value={option.id}
          onChange={(e) => setSelectedId(e.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 text-sm focus:border-[var(--accent)]"
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-[var(--dim)]">
          {fmtDate(option.firstDate)}, {fmtDate(option.lastDate)}
        </p>
      </div>

      <div className="mt-4">
        <label htmlFor="demo-capital" className="block text-sm font-medium">
          Modal awal (USD)
        </label>
        <input
          id="demo-capital"
          type="text"
          inputMode="decimal"
          value={capitalText}
          onChange={(e) => setCapitalText(e.target.value)}
          aria-invalid={capital === null}
          className="mt-1 w-full max-w-xs rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 font-num text-base focus:border-[var(--accent)]"
        />
        {capital === null && (
          <p className="mt-1 text-sm text-[var(--neg)]">
            Isi angka di atas 0.
          </p>
        )}
        <div
          className="mt-2 flex flex-wrap gap-1.5"
          role="group"
          aria-label="Pilihan cepat modal awal"
        >
          {DEMO_QUICK_CAPITAL.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCapitalText(String(n))}
              aria-pressed={capital === n}
              className={`rounded-md border px-3 py-1.5 font-num text-sm ${
                capital === n
                  ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                  : "border-[var(--border)]"
              }`}
            >
              ${fmtNum(n)}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <span className="block text-sm font-medium" id="demo-period-label">
          Periode
        </span>
        <div
          className="mt-1 flex flex-wrap gap-1.5"
          role="group"
          aria-labelledby="demo-period-label"
        >
          {["all", ...DEMO_YEARS, "custom"].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              aria-pressed={period === p}
              className={`rounded-md border px-3 py-1.5 text-sm ${
                period === p
                  ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                  : "border-[var(--border)]"
              }`}
            >
              {p === "all" ? "Semua" : p === "custom" ? "Kustom" : p}
            </button>
          ))}
        </div>
        {period === "custom" && (
          <div className="mt-2 grid max-w-md grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="demo-start"
                className="block text-sm font-medium"
              >
                Tanggal mulai
              </label>
              <input
                id="demo-start"
                type="date"
                value={customStart}
                min={option.firstDate}
                max={option.lastDate}
                onChange={(e) => setCustomStart(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 font-num text-base focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label
                htmlFor="demo-end"
                className="block text-sm font-medium"
              >
                Tanggal akhir
              </label>
              <input
                id="demo-end"
                type="date"
                value={customEnd}
                min={option.firstDate}
                max={option.lastDate}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 font-num text-base focus:border-[var(--accent)]"
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-4">
        <span className="block text-sm font-medium" id="demo-possize-label">
          Ukuran posisi
        </span>
        <div
          className="mt-1 flex flex-wrap gap-1.5"
          role="group"
          aria-labelledby="demo-possize-label"
        >
          {DEMO_POS_SIZES.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setPosSize(f)}
              aria-pressed={posSize === f}
              className={`rounded-md border px-3 py-1.5 font-num text-sm ${
                posSize === f
                  ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                  : "border-[var(--border)]"
              }`}
            >
              {Math.round(f * 100)}%
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <span className="block text-sm font-medium" id="demo-comp-label">
          Compounding
        </span>
        <div
          className="mt-1 flex flex-wrap gap-1.5"
          role="group"
          aria-labelledby="demo-comp-label"
        >
          {[
            { v: true, label: "Aktif" },
            { v: false, label: "Nonaktif" },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => setCompounding(o.v)}
              aria-pressed={compounding === o.v}
              className={`rounded-md border px-3 py-1.5 text-sm ${
                compounding === o.v
                  ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                  : "border-[var(--border)]"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={handlePlay}
        disabled={capital === null || (started && tradesQuery.isPending)}
        className="btn-primary mt-4 w-full rounded-md px-4 py-3 text-base font-semibold disabled:opacity-50 sm:w-auto sm:px-8"
      >
        {started && tradesQuery.isPending
          ? "Menyiapkan demo…"
          : started
            ? "Putar ulang demo"
            : "Putar demo"}
      </button>

      {started && tradesQuery.isPending && (
        <p role="status" className="mt-4 text-sm text-[var(--dim)]">
          Menyiapkan demo…
        </p>
      )}
      {started && tradesQuery.isError && (
        <div className="mt-4">
          <p className="text-sm text-[var(--neg)]">
            Demo gagal disusun:{" "}
            {tradesQuery.error instanceof Error
              ? tradesQuery.error.message
              : "terjadi kesalahan."}
          </p>
          <button
            type="button"
            onClick={() => tradesQuery.refetch()}
            className="mt-2 rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm font-medium"
          >
            Coba lagi
          </button>
        </div>
      )}
      {started && demo?.empty && (
        <div className="mt-4 border border-dashed border-[var(--border-strong)] px-4 py-5">
          <p className="text-sm font-medium">
            Tidak ada trade pada periode ini.
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            {fmtNum(demo.totalInRun)} trade di seluruh jendela, tidak ada
            di periode ini.
          </p>
        </div>
      )}

      {started && demo && !demo.empty && current && (
        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <div>
              <p className="text-xs text-[var(--dim)]">Saldo berjalan</p>
              <p className="font-num text-2xl font-semibold leading-tight">
                {fmtUsd(current.saldo)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--dim)]">Return berjalan</p>
              <p
                className={`font-num text-lg font-semibold leading-tight ${pnlClass(runningReturn)}`}
              >
                {pct(runningReturn)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--dim)]">Tanggal berjalan</p>
              <p className="font-num text-lg font-semibold leading-tight">
                {fmtDateTime(current.t, option.withTime)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--dim)]">Trade terlewati</p>
              <p className="font-num text-lg font-semibold leading-tight">
                {fmtNum(current.tradesDone)} dari{" "}
                {fmtNum(demo.totalTrades)}
              </p>
            </div>
          </div>

          <div className="mt-3 h-52 w-full rounded-xl bg-[var(--inset)] px-1 py-1 sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={visible}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <EmeraldFill id={fillId} />
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis
                  dataKey="t"
                  tickFormatter={(t: number) =>
                    new Date(t).toLocaleDateString("id-ID", {
                      month: "short",
                      year: "2-digit",
                    })
                  }
                  tick={{ fontSize: 11, fill: "var(--faint)" }}
                  minTickGap={48}
                />
                <YAxis
                  tickFormatter={fmtUsdAxis}
                  tick={{ fontSize: 11, fill: "var(--faint)" }}
                  width={52}
                  domain={["auto", "auto"]}
                />
                <Tooltip
                  formatter={(value: number | string, name: string) => [
                    fmtUsd(Number(value)),
                    name === "saldo"
                      ? "Saldo demo"
                      : name === "full"
                        ? "100% (tanpa money management)"
                        : name === "bench"
                          ? `Buy & Hold ${option.coin}`
                          : "Posisi masuk",
                  ]}
                  labelFormatter={(t: number) =>
                    fmtDateTime(t, option.withTime)
                  }
                  contentStyle={CHART_TOOLTIP_STYLE}
                />
                {demo.hasBench && (
                  <Line
                    type="monotone"
                    dataKey="bench"
                    stroke="var(--bench)"
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                )}
                {demo.mmActive && (
                  <Line
                    type="monotone"
                    dataKey="full"
                    stroke="var(--faint)"
                    strokeWidth={1}
                    strokeDasharray="2 3"
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="saldo"
                  stroke="var(--accent)"
                  strokeWidth={2}
                  fill={`url(#${fillId})`}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="masukVal"
                  stroke="transparent"
                  strokeWidth={0}
                  dot={(props: {
                    cx?: number;
                    cy?: number;
                    payload?: DemoPoint;
                  }) => {
                    const { cx, cy, payload } = props;
                    if (
                      cx == null ||
                      cy == null ||
                      payload?.masukVal == null ||
                      payload.tradeIdx == null
                    ) {
                      return <g key={`empty-${payload?.t ?? 0}`} />;
                    }
                    const idx = payload.tradeIdx;
                    const isSel = selectedTradeIdx === idx;
                    return (
                      <circle
                        key={`dot-${idx}-${payload.t}`}
                        cx={cx}
                        cy={cy}
                        r={isSel ? 6 : 3.5}
                        fill={isSel ? "var(--text)" : "var(--accent)"}
                        stroke={isSel ? "var(--accent)" : "var(--inset)"}
                        strokeWidth={isSel ? 2 : 1}
                        style={{ cursor: "pointer" }}
                        onClick={() => selectTrade(idx)}
                      />
                    );
                  }}
                  activeDot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--dim)]">
            <span>
              <span className="mr-1 inline-block h-0.5 w-4 align-middle bg-[var(--accent)]" />
              Saldo demo (modal {capital !== null ? fmtUsd(capital) : "-"}
              {demo.mmActive
                ? ` · ukuran posisi ${Math.round(posSize * 100)}% · compounding ${compounding ? "aktif" : "nonaktif"}`
                : ""}
              )
            </span>
            {demo.mmActive && (
              <span>
                <span className="mr-1 inline-block h-px w-4 align-middle bg-[var(--faint)]" />
                100% (tanpa money management)
              </span>
            )}
            {demo.hasBench && (
              <span>
                <span className="mr-1 inline-block h-0.5 w-4 align-middle bg-[var(--bench)]" />
                Buy &amp; Hold {option.coin} dengan modal yang sama
              </span>
            )}
            <span>
              <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle bg-[var(--accent)]" />
              Titik masuk posisi (klik titik untuk lihat trade)
            </span>
          </div>

          <div className="mt-3">
            <label
              htmlFor="demo-scrub"
              className="block text-xs text-[var(--dim)]"
            >
              Posisi putaran
            </label>
            <input
              id="demo-scrub"
              type="range"
              min={0}
              max={Math.max(0, pointsLen - 1)}
              step={1}
              value={Math.floor(pos)}
              onChange={(e) => handleScrub(Number(e.target.value))}
              className="mt-1 w-full accent-[var(--accent)]"
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggle}
              aria-label={playing ? "Jeda" : "Putar"}
              className="rounded-md bg-[var(--accent)] px-6 py-2.5 text-base font-semibold text-[var(--on-accent)]"
            >
              {playing ? "Jeda" : finished ? "Putar ulang" : "Putar"}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-2 text-sm font-medium"
            >
              Ulangi dari awal
            </button>
            <div
              className="flex gap-1"
              role="group"
              aria-label="Kecepatan putar"
            >
              {DEMO_SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSpeed(s);
                    speedRef.current = s;
                  }}
                  aria-pressed={speed === s}
                  className={`rounded-md border px-2.5 py-2 font-num text-sm ${
                    speed === s
                      ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                      : "border-[var(--border)]"
                  }`}
                >
                  {String(s).replace(".", ",")}×
                </button>
              ))}
            </div>
          </div>
          {reducedMotion && (
            <p className="mt-2 text-xs text-[var(--dim)]">
              Gerak dikurangi, kurva penuh ditampilkan.
            </p>
          )}

          {finished && (
            <div className="mt-4 border-t border-[var(--border)] pt-3">
              <h3 className="text-base font-semibold">Ringkasan akhir</h3>
              <StatGrid
                cells={[
                  {
                    label: "Saldo akhir",
                    value: fmtUsd(demo.finalSaldo),
                    sub: `dari modal ${capital !== null ? fmtUsd(capital) : "-"}`,
                  },
                  {
                    label: "Total return",
                    value: (
                      <span className={pnlClass(demo.totalReturn)}>
                        {pct(demo.totalReturn)}
                      </span>
                    ),
                  },
                  {
                    label: "Jumlah trade",
                    value: fmtNum(demo.totalTrades),
                  },
                  {
                    label: "Max DD",
                    value: (
                      <span className="text-[var(--neg)]">
                        {pct(demo.maxDd)}
                      </span>
                    ),
                  },
                ]}
              />
              {demo.hasBench && demo.benchFinal !== null && (
                <p className="mt-3 text-sm">
                  Buy &amp; Hold {option.coin}:{" "}
                  <span className="font-num font-medium">
                    {fmtUsd(demo.benchFinal)}
                  </span>
                </p>
              )}
              {demo.mmActive && (
                <p className="mt-3 text-sm">
                  100% tanpa money management:{" "}
                  <span className="font-num font-medium">
                    {fmtUsd(demo.fullFinalSaldo)}
                  </span>{" "}
                  (
                  <span className={pnlClass(demo.fullTotalReturn)}>
                    {pct(demo.fullTotalReturn)}
                  </span>
                  , max DD{" "}
                  <span className="text-[var(--neg)]">
                    {pct(demo.fullMaxDd)}
                  </span>
                  )
                </p>
              )}
            </div>
          )}

          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold">
                History trade ({fmtNum(demo.trades.length)})
              </h3>
              {selectedTradeIdx !== null && (
                <span className="text-xs text-[var(--accent)]">
                  Terpilih: trade #{selectedTradeIdx + 1}
                </span>
              )}
            </div>
            <div className="mt-2 max-h-96 overflow-auto rounded-lg border border-[var(--border)]">
              <table className="ledger-table text-left text-xs sm:text-sm">
                <thead>
                  <tr>
                    <th className={thClsHist}>#</th>
                    <th className={thClsHist}>Masuk</th>
                    <th className={thClsHist}>Keluar</th>
                    <th className={thClsHist}>Arah</th>
                    <th className={`${thClsHist} text-right`}>Harga masuk</th>
                    <th className={`${thClsHist} text-right`}>Harga keluar</th>
                    <th className={`${thClsHist} text-right`}>Hasil</th>
                    <th className={thClsHist}>Alasan</th>
                  </tr>
                </thead>
                <tbody>
                  {demo.trades.slice(0, historyLimit).map((t, idx) => {
                    const isSel = selectedTradeIdx === idx;
                    return (
                      <tr
                        key={`${t.entryTime}-${idx}`}
                        ref={(el) => {
                          if (el) rowRefs.current.set(idx, el);
                          else rowRefs.current.delete(idx);
                        }}
                        onClick={() => setSelectedTradeIdx(idx)}
                        className={
                          isSel
                            ? "cursor-pointer bg-[var(--surface2)] [border-left:3px_solid_var(--accent)]"
                            : "cursor-pointer"
                        }
                      >
                        <td className={`${tdClsHist} font-num text-[var(--dim)]`}>
                          {idx + 1}
                        </td>
                        <td className={`${tdClsHist} font-num whitespace-nowrap`}>
                          {fmtDateTime(t.entryTime, option.withTime)}
                        </td>
                        <td className={`${tdClsHist} font-num whitespace-nowrap`}>
                          {fmtDateTime(t.exitTime, option.withTime)}
                        </td>
                        <td className={tdClsHist}>
                          {SIDE_LABELS[t.side] ?? t.side}
                        </td>
                        <td className={tdClsHistPrice}>
                          {fmtPrice(t.entryPrice)}
                        </td>
                        <td className={tdClsHistPrice}>
                          {fmtPrice(t.exitPrice)}
                        </td>
                        <td
                          className={`${tdClsHist} text-right font-num font-medium ${pnlClass(t.pnlPct)}`}
                        >
                          {pct(t.pnlPct)}
                        </td>
                        <td className={`${tdClsHist} text-[var(--dim)]`}>
                          {EXIT_REASON_LABELS[t.exitReason] ?? t.exitReason}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {demo.trades.length > historyLimit && (
              <button
                type="button"
                onClick={() => setHistoryLimit((n) => n + 50)}
                className="mt-2 rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-xs font-medium"
              >
                Tampilkan 50 lagi ({demo.trades.length - historyLimit} tersisa)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MakeDryRunButton({
  sourceKind,
  sourceKey,
  coin,
  timeframe,
  onOpenDryRun,
}: {
  sourceKind: "search" | "wide";
  sourceKey: string;
  coin: CoinId;
  timeframe: Timeframe;
  onOpenDryRun?: () => void;
}) {
  const queryClient = useQueryClient();
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: () =>
      api.startDryRun({
        sourceKind,
        sourceKey,
        coin,
        timeframe,
        initialCapital: 1000,
        positionSizePct: 100,
        compounding: true,
      }),
    onSuccess: (snap) => {
      setErr(null);
      setDone(true);
      queryClient.setQueriesData({ queryKey: ["latest"] }, snap);
    },
    onError: (e) => {
      setErr(e instanceof Error ? e.message : "Dry Run gagal dibuat.");
    },
  });

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => mut.mutate()}
          disabled={mut.isPending || done}
          className="rounded-md border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm font-medium disabled:opacity-50"
        >
          {mut.isPending
            ? "Membuat Dry Run…"
            : done
              ? "Dry Run dibuat ($1.000)"
              : "Jadikan Dry Run"}
        </button>
        {done && onOpenDryRun && (
          <button
            type="button"
            onClick={onOpenDryRun}
            className="rounded-md border border-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--accent)]"
          >
            Buka Dry Run
          </button>
        )}
      </div>
      {err && <p className="mt-1 text-xs text-[var(--neg)]">{err}</p>}
    </div>
  );
}

function SearchResults({
  run,
  results,
  onOpenDryRun,
}: {
  run: RunInfo;
  results: ResultRow[];
  onOpenDryRun?: () => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("apr");
  const [moduleFilter, setModuleFilter] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const winner = useMemo(
    () => [...results].sort((a, b) => b.apr - a.apr)[0],
    [results],
  );
  const filtered = useMemo(() => {
    const base = moduleFilter
      ? results.filter((r) => r.modules.includes(moduleFilter))
      : results;
    return [...base].sort((a, b) => {
      if (sortKey === "maxDrawdown") return b.maxDrawdown - a.maxDrawdown;
      return (b[sortKey] as number) - (a[sortKey] as number);
    });
  }, [results, sortKey, moduleFilter]);
  const visible = showAll ? filtered.slice(0, 50) : filtered.slice(0, 10);
  const rankOf = useMemo(() => {
    const map = new Map<string, number>();
    [...results]
      .sort((a, b) => b.apr - a.apr)
      .forEach((r, i) => map.set(r.comboKey, i + 1));
    return map;
  }, [results]);

  if (!winner) return null;
  const coin = coinOfRun(run);
  const tf = timeframeOf(run);

  return (
    <div>
      <SnapshotLabel>
        Snapshot · {coin} · {tfLabel(tf)} · {fmtDate(run.runAt)}
      </SnapshotLabel>

      <h3 className="mt-4 text-base font-semibold">Terbaik</h3>
      <p className="mt-1 text-base font-medium">
        {entryName(winner.modules, winner.variants)}
      </p>
      <p className="text-sm text-[var(--dim)]">
        Keluar: {exitName(winner.exit)}
      </p>
      <StatGrid
        cells={[
          {
            label: "Total",
            value: (
              <span className={pnlClass(winner.totalReturn)}>
                {pct(winner.totalReturn)}
              </span>
            ),
          },
          {
            label: "APR",
            value: (
              <span className={pnlClass(winner.apr)}>{pct(winner.apr)}</span>
            ),
          },
          {
            label: "Win rate",
            value: pctPlain(winner.winRate),
            sub: `${fmtNum(winner.trades)} trade${tf !== "1d" ? ` · ±${tradesPerDay(run, winner.trades)}/hari` : ""}`,
          },
          {
            label: "Max DD",
            value: (
              <span className="text-[var(--neg)]">
                {pct(winner.maxDrawdown)}
              </span>
            ),
            sub: `Sharpe ${num2(winner.sharpe)}`,
          },
        ]}
      />
      <p className="mt-3 text-sm">
        <span className="text-[var(--dim)]">Per tahun: </span>
        <YearLine row={winner} />
      </p>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Buy &amp; Hold {coin}:{" "}
        <span className={`font-num font-medium ${pnlClass(run.benchmark.totalReturn)}`}>
          {pct(run.benchmark.totalReturn)}
        </span>
      </p>
      <TradeHistory
        mode="search"
        configKey={winner.comboKey}
        timeframe={tf}
      />

      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-medium text-[var(--accent-strong)]">
          Kurva ekuitas
        </summary>
        <div className="mt-2">
          <CurveChart
            winnerCurve={run.winnerCurve}
            benchmarkCurve={run.benchmarkCurve}
            winnerLabel="Konfigurasi terbaik"
            benchLabel={`Buy & Hold ${coin}`}
          />
          <ChartLegend
            winnerLabel="Konfigurasi terbaik"
            benchLabel={`Buy & Hold ${coin}`}
          />
        </div>
      </details>

      <h3 className="mt-6 text-base font-semibold">Peringkat konfigurasi</h3>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {fmtNum(filtered.length)} konfigurasi
        {moduleFilter ? ` · ${MODULE_LABELS[moduleFilter]}` : ""}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="sort-select" className="text-sm text-[var(--dim)]">
          Urutkan:
        </label>
        <select
          id="sort-select"
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          className="rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-1.5 text-sm focus:border-[var(--accent)]"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div
        className="mt-2 flex flex-wrap gap-1.5"
        role="group"
        aria-label="Filter indikator"
      >
        <button
          type="button"
          onClick={() => setModuleFilter(null)}
          aria-pressed={moduleFilter === null}
          className={`rounded-md border px-3 py-1.5 text-sm ${
            moduleFilter === null
              ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
              : "border-[var(--border)] bg-[var(--surface2)]"
          }`}
        >
          Semua
        </button>
        {Object.keys(MODULE_LABELS).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setModuleFilter(moduleFilter === id ? null : id)}
            aria-pressed={moduleFilter === id}
            className={`rounded-md border px-3 py-1.5 text-sm ${
              moduleFilter === id
                ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                : "border-[var(--border)] bg-[var(--surface2)]"
            }`}
          >
            {MODULE_LABELS[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 max-h-[70vh] overflow-auto rounded-xl border border-[var(--border)]">
        <table className="ledger-table text-sm">
          <thead>
            <tr>
              <th scope="col" className={thCls}>#</th>
              <th scope="col" className={thCls}>Konfigurasi</th>
              <th scope="col" className={`${thCls} text-right`}>Total</th>
              <th scope="col" className={`${thCls} text-right`}>APR</th>
              <th scope="col" className={`${thCls} hidden text-right sm:table-cell`}>
                Win rate
              </th>
              <th scope="col" className={`${thCls} hidden text-right md:table-cell`}>
                Jumlah trade
              </th>
              <th scope="col" className={`${thCls} text-right`}>Max DD</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const isOpen = expanded === r.comboKey;
              return [
                <tr
                  key={r.comboKey}
                  className="border-b border-[var(--border)] last:border-b-0"
                  style={
                    r.comboKey === winner?.comboKey
                      ? { boxShadow: "inset 2px 0 0 var(--accent)" }
                      : undefined
                  }
                >
                  <td className={`${tdCls} font-num text-[var(--dim)]`}>
                    {rankOf.get(r.comboKey) ?? "–"}
                  </td>
                  <td className={tdCls}>
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : r.comboKey)}
                      aria-expanded={isOpen}
                      className="block min-h-0 text-left font-medium"
                    >
                      {entryName(r.modules, r.variants)}{" "}
                      <span aria-hidden="true" className="text-[var(--dim)]">
                        {isOpen ? "▾" : "▸"}
                      </span>
                    </button>
                    <span className="block text-xs text-[var(--dim)]">
                      Keluar: {r.exit.short}
                      {r.exit.tpPct !== null
                        ? ` · TP +${fmtPctVal(r.exit.tpPct)}%`
                        : ""}
                      {r.exit.slPct !== null
                        ? ` · SL −${fmtPctVal(r.exit.slPct)}%`
                        : ""}
                    </span>
                    <span className="mt-0.5 hidden lg:block">
                      <YearLine row={r} />
                    </span>
                  </td>
                  <td className={`${tdCls} text-right font-num font-medium ${pnlClass(r.totalReturn)}`}>
                    {pct(r.totalReturn)}
                  </td>
                  <td className={`${tdCls} text-right font-num ${pnlClass(r.apr)}`}>
                    {pct(r.apr)}
                  </td>
                  <td className={`${tdCls} hidden text-right font-num sm:table-cell`}>
                    {pctPlain(r.winRate)}
                  </td>
                  <td className={`${tdCls} hidden text-right font-num md:table-cell`}>
                    {fmtNum(r.trades)}
                  </td>
                  <td className={`${tdCls} text-right font-num text-[var(--neg)]`}>
                    {pct(r.maxDrawdown)}
                  </td>
                </tr>,
                isOpen ? (
                  <tr key={`${r.comboKey}-detail`} className="border-b border-[var(--border)] bg-[var(--surface2)]">
                    <td colSpan={7} className="px-3 py-3">
                      <p className="text-sm">
                        <span className="text-[var(--dim)]">Per tahun: </span>
                        <YearLine row={r} />
                      </p>
                      <p className="mt-1 text-sm text-[var(--dim)]">
                        Parameter: {paramDetail(r.modules, r.variants)}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                        <strong className="text-[var(--pos)]">Masuk Long:</strong>{" "}
                        {entryRuleSummary(r.modules, r.variants, "long")}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                        <strong className="text-[var(--neg)]">Masuk Short:</strong>{" "}
                        {entryRuleSummary(r.modules, r.variants, "short")}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                        <strong className="text-[var(--text)]">Kapan keluar:</strong>{" "}
                        {exitRuleSummary(r.exit)}
                      </p>
                      <p className="mt-1 font-num text-xs text-[var(--dim)]">
                        Sharpe {num2(r.sharpe)} · ekuitas akhir{" "}
                        {num2(r.finalEquity)}× dari modal awal · win
                        rate {pctPlain(r.winRate)} · {fmtNum(r.trades)}{" "}
                        trade · kunci konfigurasi: {r.comboKey}
                      </p>
                      <MakeDryRunButton
                        sourceKind="search"
                        sourceKey={r.comboKey}
                        coin={coin}
                        timeframe={tf}
                        onOpenDryRun={onOpenDryRun}
                      />
                      <TradeHistory
                        mode="search"
                        configKey={r.comboKey}
                        timeframe={tf}
                      />
                    </td>
                  </tr>
                ) : null,
              ];
            })}
          </tbody>
        </table>
      </div>
      {filtered.length > 10 && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="mt-3 w-full rounded-md border border-[var(--border)] bg-[var(--surface2)] px-4 py-2.5 text-sm font-medium"
        >
          {showAll
            ? "Tampilkan 10 teratas saja"
            : `Tampilkan lebih banyak (sampai 50 dari ${fmtNum(filtered.length)})`}
        </button>
      )}
      <p className="mt-2 text-xs text-[var(--dim)]">
        {fmtNum(run.combosTested)} konfigurasi diuji · {run.source}
      </p>
    </div>
  );
}

function InfoSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-[var(--border)] pt-4">
      <h3 className="text-base font-semibold">{title}</h3>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-[var(--dim)]">
        {children}
      </div>
    </section>
  );
}

// The one place for explanations. The main flow carries only numbers,
// short labels, controls, and status; everything explanatory lives
// here, organised per topic.
function InfoPanel({ onClose }: { onClose: () => void }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Info</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm font-medium"
        >
          Kembali
        </button>
      </div>
      <div className="mt-4 space-y-5">
        <InfoSection title="Cara membaca hasil">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong className="text-[var(--text)]">Total</strong>, hasil
              kumulatif selama jendela uji.
            </li>
            <li>
              <strong className="text-[var(--text)]">APR</strong>, total
              yang disetahunkan (CAGR).
            </li>
            <li>
              <strong className="text-[var(--text)]">Win rate</strong> -
              persen trade tertutup yang untung.
            </li>
            <li>
              <strong className="text-[var(--text)]">Max DD</strong> -
              penurunan terdalam dari puncak ekuitas.
            </li>
            <li>
              <strong className="text-[var(--text)]">Buy &amp; Hold</strong>{" "}
, pembanding: beli &amp; tahan aset yang sama.
            </li>
            <li>
              Label <strong className="text-[var(--text)]">snapshot</strong>{" "}
              menandai aset, timeframe, dan tanggal run asal angka.
            </li>
          </ul>
        </InfoSection>

        <InfoSection title="Konfigurasi & indikator">
          <p>
            Konfigurasi = gabungan modul indikator + varian parameter +
            aturan keluar. Tiap modul memberi sinyal per candle: +1 long,
            0 datar, −1 short. Posisi mengikuti tanda jumlah sinyal dan
            dieksekusi pada candle berikutnya, tanpa mengintip ke depan.
            Periode indikator dihitung dalam candle.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {Object.entries(MODULE_DESCRIPTIONS).map(([id, desc]) => (
              <li key={id}>
                <span className="font-medium text-[var(--text)]">
                  {MODULE_LABELS[id]}:
                </span>{" "}
                {desc} Varian:{" "}
                {Object.entries(VARIANT_PARAMS[id] ?? {})
                  .map(([v, p]) => `${VARIANT_NAMES[v] ?? v} (${p})`)
                  .join(", ")}
                .
              </li>
            ))}
          </ul>
          <p>
            Aturan keluar ikut dicari: ikuti sinyal, keluar ke datar,
            keluar saat indikator yang ditunjuk berbalik (Supertrend,
            EMA, MACD, RSI, Bollinger), atau TP/SL persen. Ukuran TP/SL
            per timeframe, 15m: TP 1–3% / SL 0,5–1,5%; 1h: TP 2–6% / SL
            1–3%; harian: TP 10–30% / SL 5–15%. TP dan SL kena di candle
            yang sama → SL menang.
          </p>
        </InfoSection>

        <InfoSection title="Pencarian">
          <p>
            Pencarian bertahap (heuristik), bukan perkalian silang penuh
            yang jumlahnya jutaan: (A) semua 511 subset modul dengan
            parameter standar + semua varian untuk subset 1–2 indikator;
            (B) semua varian untuk 30 subset terbaik; (C) semua aturan
            keluar untuk 20 konfigurasi terbaik. Cakupan sama di semua
            timeframe. Angka “konfigurasi diuji” adalah jumlah nyata yang
            dievaluasi; 500 terbaik disimpan.
          </p>
        </InfoSection>

        <InfoSection title="Pencarian Luas">
          <p>
            Mode ini menjawab kelemahan pencarian bertahap: konfigurasi
            sederhana tenggelam di satu papan global. Di sini setiap
            indikator membawa grid parameternya sendiri, 120 varian
            (EMA 16, RSI 16, MACD 18, Bollinger 18, Stochastic 16, ADX 9,
            ATR 9, Volume 9, Supertrend 9), dan parameter tiap indikator
            bergerak sendiri-sendiri di dalam satu konfigurasi.
          </p>
          <p>
            Enumerasinya: ukuran 1–4 indikator adalah perkalian silang
            PENUH (3.919.975 konfigurasi). Ukuran 5–9 dibatasi 3 varian
            per modul (2 varian inti + varian standar lama, didedupe bila
            parameternya sama persis dengan varian inti) = 76.083
            konfigurasi. Total 3.996.058 konfigurasi, masing-masing diuji
            terhadap sampai 31 aturan keluar (10 pasang TP/SL, flip
            sinyal, 5 exit pembalikan indikator sendiri, 9 trailing stop,
            3 batas waktu, 3 stop ATR; exit indikator/ATR hanya berlaku
            bila modulnya ada di konfigurasi). Untuk SOL harian itu
            berarti 105.874.753 pasangan konfigurasi × exit yang
            benar-benar dievaluasi.
          </p>
          <p>
            Batas ukuran 5–9 itu fisik, bukan pilihan: grid penuh ukuran
            5–9 saja berisi 17.735.929.999 konfigurasi ≈ 549,8 miliar
            backtest, tidak terhitung pada kecepatan realistis mana pun.
            Yang dijalankan adalah maksimum yang bisa dihitung: 1–4
            penuh + 5–9 tiga varian per modul.
          </p>
          <p>
            Eksekusi dimulai dari kalibrasi: throughput mesin diukur pada
            sampel nyata (SOL harian terukur 9.174 pasangan/detik,
            proyeksi 3,2 jam), lalu aturan tahap memilih satu tahap bila
            proyeksi ≤ ±3 jam, atau dua tahap bila lebih: Tahap A menilai
            semua pasangan pada jendela 2023–2024, Tahap B menilai ulang
            ±5.000 terbaik per kategori pada jendela penuh 2023–2026
            (SOL harian: 21.564 pasangan). Angka tahap A/B tercatat
            terpisah di metadata run dan tampil di mode ini apa adanya.
          </p>
          <p>
            Hasil disimpan PER kategori jumlah indikator: kategori 1
            lengkap seluruhnya (2.864 pasangan untuk SOL harian, tabel
            per indikator tunggal, mis. RSI saja 16 varian × 24 exit,
            selalu bisa diaudit), kategori lain top 200 dengan satu
            keluarga exit maksimal 40% kursi (kategori 4 SOL harian
            berhenti di 165 baris justru karena plafon ini mengikat dua
            keluarga di tepat 40%). Label “terbaik dari N yang diuji”
            memakai N nyata dari generator yang sama.
          </p>
          <p>
            <strong className="text-[var(--text)]">
              Peringatan overfitting:
            </strong>{" "}
            dari jutaan uji, pemenang teratas bisa menang karena
            kebetulan statistik, bukan karena keunggulan nyata. Angka
            Pencarian Luas adalah bahan seleksi, bukan bukti. Sebelum
            dipercaya, konfigurasi wajib lolos gerbang konsistensi lintas
            tahun (periksa kolom per tahun, jangan hanya APR total),
            dan Dry Run forward. Mode lama, hasil lama,
            dan Dry Run yang berjalan tidak disentuh mode ini.
          </p>
        </InfoSection>

        <InfoSection title="Hasil tersimpan & kecepatan">
          <p>
            Setiap hasil backtest disimpan dengan kunci yang dibentuk
            dari mode, aset, timeframe, konfigurasi + aturan keluar,
            biaya (fee/funding/leverage), dan sidik data, jumlah
            candle, candle pertama dan terakhir, serta sumbernya
            (keluarga basis menambah sidik seri funding; mode selektif
            menambah sidik seri harian gerbangnya).
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Permintaan yang sama persis pada data yang sama
              disajikan dari simpanan, tanpa menghitung ulang -
              labelnya: “Hasil tersimpan · dihitung &lt;waktu
              hitung aslinya&gt; · data s.d. &lt;tanggal candle
              terakhir&gt;”.
            </li>
            <li>
              Bila candle baru masuk, sidik data berubah dan hasil
              dihitung ulang otomatis, jendela backtest selalu
              seluruh riwayat, jadi hasil lama tidak pernah
              disajikan diam-diam sebagai hasil baru.
            </li>
            <li>
              History trade: replay pertama disimpan; pembukaan
              berikutnya membaca simpanan itu. Demo memakai daftar
              yang sama persis.
            </li>
            <li>
              Pencarian Luas: run yang sudah selesai untuk setelan +
              data yang sama disajikan lagi, tidak dimulai dari nol;
              run yang masih berjalan dilanjutkan dari kursornya.
            </li>
            <li>
              Seri sinyal indikator yang sudah dihitung dipakai ulang
              antar-mode selama data candle-nya persis sama.
            </li>
            <li>
              Retensi: maksimal 3 versi sidik data terbaru per mode,
              aset, dan timeframe; kurva ekuitas hanya disimpan
              untuk pemenang/header.
            </li>
            <li>
              Versi mesin tercatat di dalam kunci: bila logika mesin
              berubah, simpanan lama otomatis tidak terpakai lagi.
            </li>
            <li>
              Simpanan tidak membuat hasil lebih benar, angka dari
              pencarian besar tetap batas atas yang optimistis
              (risiko overfitting tidak berubah).
            </li>
            <li>
              Dry Run tidak memakai simpanan ini sama sekali: ia
              selalu menilai candle tutup baru secara forward.
            </li>
          </ul>
        </InfoSection>

        <InfoSection title="Demo">
          <p>
            Putar ulang trade satu konfigurasi tersimpan: trade disaring
            ke periode pilihan, lalu modal dikompound dari pertumbuhan
            ekuitas tiap trade, besaran yang sama dengan kolom Kumulatif
            di history trade, jadi saldo akhir sama dengan ekuitas akhir
            replay. Ukuran posisi dan compounding adalah lapisan simulasi
            tampilan di atas replay; engine backtest selalu memakai 100%
            ekuitas dan biaya diasumsikan sebanding dengan ukuran posisi.
            Max DD demo dihitung dari kurva saldo per trade, bisa berbeda
            dari max DD ringkasan (per candle). Bukan prediksi.
          </p>
        </InfoSection>

        <InfoSection title="Dry Run">
          <ul className="list-disc space-y-1 pl-5">
            <li>Uang virtual, bukan dana sungguhan.</li>
            <li>Fee selalu dihitung, sama seperti backtest.</li>
            <li>
              Tanpa look-ahead: sinyal dari candle yang sudah tutup,
              eksekusi pada candle berikutnya.
            </li>
            <li>
              Terpisah dari live: tidak ada kredensial exchange, tidak ada
              endpoint order, dry run tidak bisa mengirim order sungguhan.
            </li>
            <li>
              Mesin yang sama dengan backtest; untuk grid &amp; basis,
              jendela forward dimainkan ulang dengan mesin keluarganya.
            </li>
            <li>
              Setiap evaluasi tercatat di log, waktu, harga, sinyal, aksi
              atau alasan, termasuk siklus tanpa sinyal. Siklus terlewat
              dievaluasi berurutan saat refresh berikutnya dan ditandai
              sebagai tangkapan terlewat.
            </li>
            <li>
              Wallet, posisi, trade, dan kurva saldo tersimpan persisten
              dan selamat dari restart. Nilai hasilnya setelah minimal
              ±7 hari berjalan.
            </li>
          </ul>
        </InfoSection>

        <InfoSection title="Sumber data">
          <p>
            Harian dari Coinbase Exchange; 15 menit dan 1 jam dari arsip
            Binance Vision + ekor terbaru Coinbase; cadangan Yahoo
            Finance. Volume Binance dalam satuan aset; indikator volume
            relatif terhadap rata-rata 20 candle-nya sendiri.
          </p>
          <p>
            <strong className="text-[var(--text)]">XAUUSD</strong> diwakili
            proksi PAXG (1 PAXG = 1 troy ounce emas fisik): arsip Binance
            Vision PAXGUSDT + ekor Coinbase PAXG-USD, cadangan harian
            futures COMEX GC=F. PAXG diperdagangkan 24/7; pasar emas spot
            tutup akhir pekan, jadi candle akhir pekannya cenderung datar.
          </p>
          <p>
            <strong className="text-[var(--text)]">HYPE</strong>, jendela
            ±2 tahun: token meluncur Desember 2024, tidak ada data 2023.
            Harian dari API Hyperliquid (sejak listing 5 Des 2024); 15m
            dan 1h dari KuCoin (listing 7 Des 2024) + ekor Coinbase.
            APR-nya tahunan atas jendela ±2 tahun itu, lebih tidak
            stabil, jangan bandingkan mentah dengan aset 2023–2026.
          </p>
          <p>
            <strong className="text-[var(--text)]">TRX</strong> tidak
            listing di Coinbase: semua timeframe dari arsip Binance Vision
            TRXUSDT tanpa ekor Coinbase, cadangan Yahoo TRX-USD.{" "}
            <strong className="text-[var(--text)]">PEPE &amp; SUI</strong>{" "}
            data sejak listing Mei 2023, tahun 2023 hanya Mei–Desember.
          </p>
          <p>
            Funding basis dari arsip Binance Futures per 8 jam: aset
            kripto sejak Januari 2023, HYPEUSDT sejak Mei 2025, PAXGUSDT
            sejak Maret 2025. Basis hanya diuji pada jendela yang arsip
            funding-nya mencakup, jendelanya tertulis di hasil.
          </p>
        </InfoSection>

        <InfoSection title="Biaya yang dimodelkan">
          <p>
            Fee taker per sisi perubahan posisi dan funding flat per hari
            dari notional selama posisi terbuka, dibebankan pro-rata per
            candle dan diskalakan leverage. Funding riil berfluktuasi per
            8 jam; slippage dan spread tidak dimodelkan, pada scalping
            nyata keduanya sering sebesar fee itu sendiri, jadi hasil
            scalping di sini adalah batas atas yang optimistis. Fee
            0,05% per sisi = 0,1% pulang-pergi = 10% dari target TP 1%.
          </p>
        </InfoSection>

        <InfoSection title="History trade">
          <p>
            Snapshot hanya menyimpan angka ringkasan. “History trade”
            memainkan ulang konfigurasi persis apa adanya pada jendela
            candle run asalnya, kali ini dengan pencatatan trade.
            Daftar hasil replay pertama disimpan (lihat topik “Hasil
            tersimpan & kecepatan”); pembukaan berikutnya membacanya
            dari simpanan. Hasil
            per trade adalah perubahan ekuitas selama trade itu (sudah
            termasuk fee dan funding yang dimodelkan). Bila sumber data
            sudah diperbarui sejak run asal, replay bisa sedikit berbeda
            dari ringkasan, selisihnya ditampilkan di atas daftar. Trade
            yang masih terbuka di akhir data dinilai pada penutupan
            candle terakhir. Untuk grid, satu trade = satu lot terjual;
            untuk basis, satu posisi cash-and-carry. Portofolio tidak
            punya history tunggal, history tiap kakinya ada di mode
            masing-masing.
          </p>
        </InfoSection>

        <InfoSection title="Risiko & keterbatasan">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Tidak ada strategi yang untung di semua kondisi pasar.
              Portofolio menyebar risiko, bukan menghapusnya.
            </li>
            <li>
              Pemenang dipilih dari ribuan konfigurasi pada data historis
              yang sama, sebagian keunggulannya bisa overfitting atau
              keberuntungan. Kaki portofolio mewarisi risiko yang sama.
            </li>
            <li>
              Max DD historis adalah penurunan yang benar-benar terjadi di
              periode uji, modal bisa turun sebesar itu sebelum pulih.
            </li>
            <li>
              Grid menahan inventaris saat harga jatuh jauh; basis bisa
              rugi bila funding berbalik negatif lebih cepat daripada
              aturan keluarnya.
            </li>
            <li>
              Semua mode adalah backtest historis, kecuali Dry Run
              (forward, uang virtual). Kinerja masa lalu tidak menjamin
              hasil berikutnya.
            </li>
          </ul>
        </InfoSection>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ Dry Run
// Forward paper simulation of stored configurations. The virtual
// wallet, positions, trades, and every evaluation live server-side
// (dryrun_runs) and survive restarts; a scheduled refresh evaluates
// new closed candles. This is NOT live trading: no exchange
// credentials, no order endpoints — virtual money only.

type DryRunRow = Snapshot["dryRuns"][number];

type DryOption = {
  id: string;
  kind: "search" | "wide";
  key: string;
  coin: CoinId;
  timeframe: Timeframe;
  label: string;
  recommended: boolean;
};

function DryRunCard({
  run,
  busy,
  onAction,
}: {
  run: DryRunRow;
  busy: boolean;
  onAction: (action: "refresh" | "stop" | "resume" | "reset" | "delete", id: number) => void;
}) {
  const running = run.status === "running";
  const fillId = useId().replace(/:/g, "");
  const evals = [...run.evaluations].slice(-15).reverse();
  const trades = [...run.trades].slice(-20).reverse();
  const chartData = run.equityCurve.map((p) => ({
    t: p.t,
    saldo: p.v,
  }));
  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4 [box-shadow:var(--card-shadow)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold">
          {run.sourceLabel}
          {run.modules.length > 0
            ? `, ${entryName(run.modules, run.variants)}`
            : run.configLabel
              ? `, ${run.configLabel}`
              : ""}
        </h3>
        <span
          className={`rounded px-2 py-0.5 text-xs font-semibold ${running ? "chip-running" : "bg-[var(--surface3)]"}`}
        >
          {running ? "BERJALAN · DRY RUN" : "BERHENTI · DRY RUN"}
        </span>
      </div>
      <p className="mt-1 text-xs text-[var(--dim)]">
        Uang virtual
        {run.exit ? ` · Keluar: ${run.exit.short}` : ""} · Modal{" "}
        {fmtUsd(run.initialCapital)} · Posisi{" "}
        {pctPlain(run.positionSizePct / 100, 0)} ·{" "}
        {run.compounding ? "Compounding" : "Tanpa compounding"} · Sejak{" "}
        {fmtDate(run.createdAt)} · Eval berikutnya{" "}
        {run.nextEvalAt > 0
          ? fmtDateTime(run.nextEvalAt, run.timeframe !== "1d")
          : "-"}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <p className="text-xs text-[var(--dim)]">Saldo virtual</p>
          <p className="font-num text-lg font-semibold">{fmtUsd(run.balance)}</p>
          <p className={`font-num text-sm ${run.totalReturn >= 0 ? "text-[var(--pos)]" : "text-[var(--neg)]"}`}>
            {pct(run.totalReturn)} sejak mulai
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--dim)]">Evaluasi / trade</p>
          <p className="font-num text-lg font-semibold">
            {fmtNum(run.evalCount)} / {fmtNum(run.tradeCount)}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--dim)]">Harga terakhir</p>
          <p className="font-num text-lg font-semibold">
            {run.lastPrice > 0 ? fmtUsd(run.lastPrice) : "-"}
          </p>
          <p className="text-xs text-[var(--dim)]">{run.coin} · {tfLabel(run.timeframe)}</p>
        </div>
        <div>
          <p className="text-xs text-[var(--dim)]">Posisi terbuka</p>
          {run.position ? (
            <>
              <p className="text-lg font-semibold">
                {run.position.side === "long"
                  ? "Long"
                  : run.position.side === "short"
                    ? "Short"
                    : run.position.side === "grid"
                      ? "Grid (lot terbuka)"
                      : "Basis (terbuka)"}
              </p>
              <p className="font-num text-sm">
                masuk {fmtUsd(run.position.entryPrice)} · belum terealisasi{" "}
                <span className={run.position.unrealizedPct >= 0 ? "text-[var(--pos)]" : "text-[var(--neg)]"}>
                  {pct(run.position.unrealizedPct)}
                </span>
              </p>
            </>
          ) : (
            <p className="text-lg font-semibold">-</p>
          )}
        </div>
      </div>

      {chartData.length > 1 && (
        <div className="mt-3 h-40 w-full rounded-xl bg-[var(--inset)] px-1 py-1" aria-label="Kurva saldo virtual dry run">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <EmeraldFill id={fillId} />
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis
                dataKey="t"
                tickFormatter={(t: number) => fmtDate(new Date(t).toISOString())}
                tick={{ fontSize: 11, fill: "var(--faint)" }}
                minTickGap={40}
              />
              <YAxis
                tickFormatter={(v: number) => fmtUsdAxis(v)}
                tick={{ fontSize: 11, fill: "var(--faint)" }}
                width={64}
                domain={["auto", "auto"]}
              />
              <Tooltip
                formatter={(v: number) => [fmtUsd(v), "Saldo virtual"]}
                labelFormatter={(t: number) => fmtDateTime(t, run.timeframe !== "1d")}
                contentStyle={CHART_TOOLTIP_STYLE}
              />
              <ReferenceLine
                y={run.initialCapital}
                stroke="var(--bench)"
                strokeDasharray="5 4"
                strokeWidth={1}
              />
              <Area type="monotone" dataKey="saldo" stroke="var(--accent)" strokeWidth={2} fill={`url(#${fillId})`} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="mt-3 border-t border-[var(--border)] pt-2 text-sm">
        Backtest: APR {pct(run.backtestApr)} · total{" "}
        {pct(run.backtestTotal)} · {fmtNum(run.backtestTrades)} trade
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {running && (
          <button type="button" disabled={busy} onClick={() => onAction("refresh", run.id)} className="rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-sm font-medium disabled:opacity-50">
            Segarkan evaluasi
          </button>
        )}
        {running ? (
          <button type="button" disabled={busy} onClick={() => onAction("stop", run.id)} className="rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-sm font-medium disabled:opacity-50">
            Berhenti
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={() => onAction("resume", run.id)} className="rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-sm font-medium disabled:opacity-50">
            Lanjutkan
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => onAction("reset", run.id)} className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-[var(--dim)] disabled:opacity-50">
          Reset
        </button>
        <button type="button" disabled={busy} onClick={() => onAction("delete", run.id)} className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-[var(--neg)] disabled:opacity-50">
          Hapus
        </button>
      </div>

      <details className="mt-3" open={run.evalCount <= 2}>
        <summary className="cursor-pointer text-sm font-medium">
          Log evaluasi ({fmtNum(run.evaluations.length)})
        </summary>
        {evals.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--dim)]" role="status">
            Menunggu evaluasi pertama.
          </p>
        ) : (
          <ul className="mt-2 space-y-2 rounded-xl bg-[var(--inset)] px-3 py-2">
            {evals.map((e, i) => (
              <li key={`${e.t}-${i}`} className="border-b border-[var(--border)] pb-2 text-sm last:border-b-0">
                <span className="font-num text-xs text-[var(--dim)]">
                  {fmtDateTime(e.candleT, run.timeframe !== "1d")} UTC · harga {fmtUsd(e.price)} · sinyal {e.signal > 0 ? "long" : e.signal < 0 ? "short" : "datar"} · saldo {fmtUsd(e.balance)}
                </span>
                <span className="block font-medium">{e.action}</span>
                <span className="block leading-relaxed text-[var(--dim)]">{e.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </details>

      {trades.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm font-medium">
            Log trade selesai ({fmtNum(run.tradeCount)})
          </summary>
          <ul className="mt-2 space-y-1.5 rounded-xl bg-[var(--inset)] px-3 py-2">
            {trades.map((t, i) => (
              <li key={`${t.entryTime}-${i}`} className="flex flex-wrap justify-between gap-2 border-b border-[var(--border)] pb-1.5 text-sm last:border-b-0">
                <span>
                  <span className={t.side === "long" ? "font-medium text-[var(--pos)]" : t.side === "short" ? "font-medium text-[var(--neg)]" : "font-medium"}>
                    {t.side === "long" ? "Long" : t.side === "short" ? "Short" : t.side}
                  </span>{" "}
                  {fmtDateTime(t.entryTime, run.timeframe !== "1d")} → {fmtDateTime(t.exitTime, run.timeframe !== "1d")} · {t.exitReason}
                </span>
                <span className={`font-num font-medium ${t.pnlUsd >= 0 ? "text-[var(--pos)]" : "text-[var(--neg)]"}`}>
                  {fmtUsd(t.pnlUsd)} ({pct(t.pnlPct)})
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

function DryRunMode({ data }: { data: Snapshot | undefined }) {
  const queryClient = useQueryClient();
  const top3Query = useQuery({
    queryKey: ["top3"],
    queryFn: () => api.getTop3({}),
  });
  const options = useMemo<DryOption[]>(() => {
    const out: DryOption[] = [];
    for (const g of top3Query.data?.groups ?? []) {
      const srcLabel = g.source === "search" ? "Pencarian" : "Pencarian Luas";
      g.items.forEach((item, i) => {
        out.push({
          id: `${g.source}:${g.coin}:${g.timeframe}:${item.comboKey}`,
          kind: g.source,
          key: item.comboKey,
          coin: g.coin,
          timeframe: g.timeframe,
          label: `${srcLabel} ${g.coin} · ${tfLabel(g.timeframe)}, #${i + 1} ${entryName(item.modules, item.variants)} · Keluar: ${item.exit.short} · APR ${pct(item.apr)}${i === 0 ? " ★" : ""}`,
          recommended: i === 0,
        });
      });
    }
    return out;
  }, [top3Query.data]);

  const recommended = options.find((o) => o.recommended) ?? options[0];
  const [selectedId, setSelectedId] = useState("");
  const option = options.find((o) => o.id === selectedId) ?? recommended;
  const [capitalText, setCapitalText] = useState("1000");
  const capital = parseCapital(capitalText);
  const [posSize, setPosSize] = useState(1);
  const [compounding, setCompounding] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const apply = (snap: Snapshot) => {
    setError(null);
    queryClient.setQueriesData({ queryKey: ["latest"] }, snap);
  };
  const fail = (e: unknown) =>
    setError(e instanceof Error ? e.message : "Aksi dry run gagal. Coba lagi.");

  const startMutation = useMutation({
    mutationFn: async () => {
      if (!option) throw new Error("Tidak ada konfigurasi terpilih.");
      if (capital === null) throw new Error("Modal virtual tidak valid.");
      return api.startDryRun({
        sourceKind: option.kind,
        sourceKey: option.key,
        coin: option.coin,
        timeframe: option.timeframe,
        initialCapital: capital,
        positionSizePct: Math.round(posSize * 100),
        compounding,
      });
    },
    onSuccess: apply,
    onError: fail,
  });
  const refreshAllMutation = useMutation({
    mutationFn: async () => api.refreshDryRun({}),
    onSuccess: apply,
    onError: fail,
  });
  const actionMutation = useMutation({
    mutationFn: async (input: { action: "refresh" | "stop" | "resume" | "reset" | "delete"; id: number }) => {
      if (input.action === "refresh") return api.refreshDryRun({ runId: input.id });
      if (input.action === "stop") return api.stopDryRun({ runId: input.id });
      if (input.action === "resume") return api.resumeDryRun({ runId: input.id });
      if (input.action === "reset") return api.resetDryRun({ runId: input.id });
      return api.deleteDryRun({ runId: input.id });
    },
    onSuccess: apply,
    onError: fail,
  });
  const busy = startMutation.isPending || refreshAllMutation.isPending || actionMutation.isPending;

  if (!data || top3Query.isPending) {
    return (
      <p role="status" className="text-sm text-[var(--dim)]">
        Memuat hasil tersimpan…
      </p>
    );
  }
  const runs = data.dryRuns;
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-3 [border-left:3px_solid_var(--accent)]">
        <p className="text-base font-bold">
          DRY RUN: uang virtual
        </p>
        <p className="mt-1 text-sm">
          Simulasi forward · fee dihitung · tanpa look-ahead · tanpa order
        </p>
      </div>

      <section aria-label="Buat dry run baru" className="rounded-2xl border border-[var(--border)] px-4 py-4">
        <h3 className="text-base font-semibold">Buat dry run baru</h3>
        {!option ? (
          <p className="mt-2 text-sm text-[var(--dim)]">
            Belum ada konfigurasi. Jalankan Pencarian
            dulu.
          </p>
        ) : (
          <>
            <label htmlFor="dry-config" className="mt-3 block text-sm font-medium">
              Konfigurasi tersimpan
            </label>
            <select
              id="dry-config"
              value={option.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 text-sm focus:border-[var(--accent)]"
            >
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="dry-capital" className="block text-sm font-medium">
                  Modal virtual (USD)
                </label>
                <input
                  id="dry-capital"
                  {...FIELDS.startDryRun.initialCapital}
                  inputMode="decimal"
                  value={capitalText}
                  onChange={(e) => setCapitalText(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 font-num text-base focus:border-[var(--accent)]"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {DEMO_QUICK_CAPITAL.map((v) => (
                    <button key={v} type="button" onClick={() => setCapitalText(String(v))} className="rounded border border-[var(--border)] bg-[var(--surface2)] px-2 py-1 font-num text-xs">
                      ${v.toLocaleString("id-ID")}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-sm font-medium" id="dry-possize-label">Ukuran posisi</span>
                <div className="mt-1 flex flex-wrap gap-1" role="group" aria-labelledby="dry-possize-label">
                  {DEMO_POS_SIZES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={posSize === s}
                      onClick={() => setPosSize(s)}
                      className={`rounded-md border px-2.5 py-2 font-num text-sm ${posSize === s ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold" : "border-[var(--border)] text-[var(--dim)]"}`}
                    >
                      {Math.round(s * 100)}%
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-sm font-medium" id="dry-comp-label">Compounding</span>
                <div className="mt-1 grid grid-cols-2 gap-1 rounded-md border border-[var(--border)] p-1" role="group" aria-labelledby="dry-comp-label">
                  {[
                    [true, "Aktif"],
                    [false, "Nonaktif"],
                  ].map(([v, label]) => (
                    <button
                      key={String(v)}
                      type="button"
                      aria-pressed={compounding === v}
                      onClick={() => setCompounding(v as boolean)}
                      className={`rounded px-2 py-2 text-sm font-medium ${compounding === v ? "bg-[var(--surface2)] font-semibold" : "text-[var(--dim)]"}`}
                    >
                      {label as string}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={busy || capital === null}
              onClick={() => startMutation.mutate()}
              className="btn-primary mt-4 w-full rounded-md px-4 py-3 text-base font-semibold disabled:opacity-50"
            >
              {startMutation.isPending ? "Membuat…" : "Mulai dry run"}
            </button>
            <p className="mt-2 text-xs text-[var(--dim)]">
              Maks 30 run · nilai setelah ±7 hari
            </p>
          </>
        )}
        {error && (
          <div role="alert" className="mt-3 rounded-xl border border-[var(--neg)] px-3 py-2.5 [border-left:3px_solid_var(--neg)]">
            <p className="text-sm font-medium text-[var(--neg)]">{error}</p>
          </div>
        )}
      </section>

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold">
          Run tersimpan ({fmtNum(runs.length)})
        </h3>
        {runs.some((r) => r.status === "running") && (
          <button
            type="button"
            disabled={busy}
            onClick={() => refreshAllMutation.mutate()}
            className="rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-sm font-medium disabled:opacity-50"
          >
            {refreshAllMutation.isPending ? "Menyegarkan…" : "Segarkan semua"}
          </button>
        )}
      </div>
      {runs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-5">
          <p className="text-sm font-medium">Belum ada dry run.</p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            Buat run dari formulir di atas.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {runs.map((r) => (
            <DryRunCard
              key={r.id}
              run={r}
              busy={busy}
              onAction={(action, id) => actionMutation.mutate({ action, id })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const WIDE_CATEGORIES: { id: number; label: string }[] = [
  { id: 1, label: "1" },
  { id: 2, label: "2" },
  { id: 3, label: "3" },
  { id: 4, label: "4" },
  { id: 5, label: "5+" },
];

// Pencarian Luas: full parameter grid, results stored per
// indicator-count category. The run advances in bounded server
// chunks; this section drives the loop while it is open (a scheduled
// job also advances it in the background) and renders the
// per-category board once the run is done.
function WideSection({ settings }: { settings: RunSettings }) {
  const queryClient = useQueryClient();
  const pairQuery = useQuery({
    queryKey: ["wide", settings.coin, settings.timeframe],
    queryFn: () =>
      api.getWideLatest({ coin: settings.coin, timeframe: settings.timeframe }),
  });
  // Snapshot semantics like the other modes: when the selected pair
  // has no run yet, show the most recent run that exists (its own
  // snapshot label states its asset/timeframe).
  const latestQuery = useQuery({
    queryKey: ["wide", "latest-any"],
    queryFn: () => api.getWideLatest({}),
    enabled: !!pairQuery.data && !pairQuery.data.run,
  });
  const wide = {
    data: pairQuery.data?.run ? pairQuery.data : latestQuery.data,
    isPending: pairQuery.isPending || (!pairQuery.data?.run && latestQuery.isPending),
    isError: pairQuery.isError,
    refetch: () => {
      void pairQuery.refetch();
      void latestQuery.refetch();
    },
  };
  const run: WideRunInfo | null = wide.data?.run ?? null;
  // A finished run's results — the winners, the category board, and
  // the per-row "Jadikan Dry Run" / "History trade" actions inside
  // it — must stay reachable while a NEWER run is still in
  // progress. The board used to be gated on the selected pair's run
  // being done, so a long-running run (e.g. SOL 15 menit) hid every
  // finished result behind its progress bar. When the shown run is
  // not done, fall back to the most recent finished run's snapshot
  // and board that instead (its own label states its asset and
  // timeframe).
  const doneQuery = useQuery({
    queryKey: ["wide", "latest-done"],
    queryFn: () => api.getWideLatest({ onlyDone: true }),
    enabled: !!wide.data && wide.data.run?.status !== "done",
  });
  const boardRun: WideRunInfo | null =
    run?.status === "done" ? run : (doneQuery.data?.run ?? null);
  const boardData: WideData | undefined =
    boardRun && run && boardRun.id === run.id ? wide.data : doneQuery.data;
  const [category, setCategory] = useState(1);
  const [moduleFilter, setModuleFilter] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(50);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const stopRef = useRef(false);

  const catQuery = useQuery({
    queryKey: ["wide-category", boardRun?.id, category, moduleFilter],
    queryFn: () =>
      api.getWideCategory({
        category,
        module: moduleFilter ?? undefined,
        runId: boardRun?.id,
      }),
    enabled: !!boardRun && boardRun.status === "done",
  });
  const catData: WideCategoryData | undefined = catQuery.data;

  async function advanceLoop(runId: number, coin: string, timeframe: string) {
    setAdvancing(true);
    stopRef.current = false;
    setError(null);
    try {
      for (let i = 0; i < 600 && !stopRef.current; i++) {
        const runOut = await api.advanceWideSearch({ runId });
        const snap = await api.getWideLatest({
          coin: coin as CoinId,
          timeframe: timeframe as Timeframe,
        });
        queryClient.setQueryData(["wide", coin, timeframe], snap);
        queryClient.setQueryData(["wide", "latest-any"], snap);
        if (runOut.status !== "running") {
          queryClient.invalidateQueries({ queryKey: ["top3"] });
          break;
        }
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Pencarian luas gagal dilanjutkan.",
      );
    } finally {
      setAdvancing(false);
    }
  }

  async function startRun() {
    setError(null);
    setNotice(null);
    try {
      const started = await api.startWideSearch({
        coin: settings.coin,
        timeframe: settings.timeframe,
        feePct: settings.feePct,
        fundingPctPerDay: settings.fundingPctPerDay,
        leverage: settings.leverage,
      });
      if (started.servedFromCache) {
        // A finished run for these exact settings on this exact
        // data already exists — it is served, not restarted.
        setNotice(
          `Hasil tersimpan · selesai ${fmtDateTime(Date.parse(started.updatedAt), true)} · data s.d. ${started.lastDate} (${fmtNum(started.candleCount)} candle)`,
        );
        const snap = await api.getWideLatest({
          coin: started.coin as CoinId,
          timeframe: started.timeframe as Timeframe,
        });
        queryClient.setQueryData(
          ["wide", started.coin, started.timeframe],
          snap,
        );
        queryClient.setQueryData(["wide", "latest-any"], snap);
        return;
      }
      await advanceLoop(started.id, started.coin, started.timeframe);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Pencarian luas gagal dimulai.",
      );
    }
  }

  // Opening the section with an unfinished run resumes driving it.
  const autoResumedFor = useRef<number | null>(null);
  useEffect(() => {
    if (
      run &&
      run.status === "running" &&
      autoResumedFor.current !== run.id &&
      !advancing
    ) {
      autoResumedFor.current = run.id;
      void advanceLoop(run.id, run.coin, run.timeframe);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.id, run?.status]);

  const [dryBusyKey, setDryBusyKey] = useState<string | null>(null);

  async function makeDryRun(row: WideRow) {
    if (dryBusyKey) return;
    setDryBusyKey(row.comboKey);
    setError(null);
    setNotice(null);
    try {
      const snap = await api.startDryRun({
        sourceKind: "wide",
        sourceKey: row.comboKey,
        initialCapital: 1000,
        positionSizePct: 100,
        compounding: true,
      });
      queryClient.setQueriesData({ queryKey: ["latest"] }, snap);
      setNotice("Dry Run dibuat dari konfigurasi ini, lihat mode Dry Run.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dry Run gagal dibuat.");
    } finally {
      setDryBusyKey(null);
    }
  }

  if (wide.isPending) {
    return (
      <p role="status" className="text-sm text-[var(--dim)]">
        Memuat pencarian luas…
      </p>
    );
  }
  if (wide.isError) {
    return (
      <div role="alert" className="rounded-2xl border border-[var(--neg)] px-4 py-4 [border-left:3px_solid_var(--neg)]">
        <p className="text-sm font-semibold text-[var(--neg)]">
          Pencarian luas gagal dimuat.
        </p>
        <button
          type="button"
          onClick={() => wide.refetch()}
          className="mt-3 rounded-md border border-[var(--border-strong)] px-4 py-2 text-sm font-medium"
        >
          Coba muat lagi
        </button>
      </div>
    );
  }

  const pctDone =
    run && run.combosPlanned > 0
      ? Math.min(100, (run.combosExecuted / run.combosPlanned) * 100)
      : 0;
  const stageLabel =
    run?.stageMode === "two"
      ? run.stage === "B"
        ? "Tahap B · jendela penuh 2023–2026"
        : run.stage === "done"
          ? "Dua tahap · selesai"
          : "Tahap A · jendela 2023–2024"
      : "Satu tahap · jendela penuh";
  const boardRows = catData?.rows ?? [];
  const visibleRows = boardRows.slice(0, visibleCount);

  return (
    <div>
      {!run ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-5">
          <p className="text-sm font-medium">Belum ada hasil untuk mode ini.</p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
            Grid parameter penuh 9 indikator × 31 aturan keluar ·{" "}
            {settings.coin} {tfLabel(settings.timeframe)}
          </p>
          <button
            type="button"
            onClick={startRun}
            disabled={advancing}
            className="btn-primary mt-3 rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {advancing
              ? "Menjalankan…"
              : `Mulai pencarian luas · ${settings.coin} · ${tfLabel(settings.timeframe)}`}
          </button>
        </div>
      ) : (
        <>
          <SnapshotLabel>
            Snapshot · {run.coin} · {tfLabel(run.timeframe)} ·{" "}
            {fmtDate(run.createdAt)}
          </SnapshotLabel>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {run.status === "running" ? (
              <span className="chip-running inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-semibold">
                BERJALAN
              </span>
            ) : run.status === "done" ? (
              <span className="inline-flex items-center gap-2 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-semibold text-[var(--dim)]">
                SELESAI
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-md border border-[var(--neg)] px-2.5 py-1 text-xs font-semibold text-[var(--neg)]">
                ERROR
              </span>
            )}
            <span className="text-sm text-[var(--dim)]">{stageLabel}</span>
          </div>

          <div className="mt-3">
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface3)]"
              role="progressbar"
              aria-valuenow={Math.round(pctDone)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Kemajuan pencarian luas"
            >
              <div
                className="h-full bg-[var(--accent)]"
                style={{ width: `${pctDone}%` }}
              />
            </div>
            <p className="mt-1.5 font-num text-sm">
              {fmtNum(run.combosExecuted)}{" "}
              <span className="text-[var(--dim)]">
                / {fmtNum(run.combosPlanned)} pasangan konfigurasi × exit ·{" "}
                {pctDone.toFixed(1).replace(".", ",")}%
              </span>
            </p>
            {run.stageMode === "two" && (
              <p className="mt-0.5 text-sm text-[var(--dim)]">
                Tahap A {fmtNum(run.combosStageA)} · Tahap B{" "}
                {fmtNum(run.combosStageB)} dievaluasi ulang jendela penuh
              </p>
            )}
            {run.calibration && (
              <p className="mt-0.5 text-sm text-[var(--dim)]">
                Kalibrasi terukur: {fmtNum(run.calibration.pairsPerSec)}{" "}
                pasangan/detik · proyeksi{" "}
                {num2(run.calibration.projectedHours)} jam
              </p>
            )}
            <p className="mt-0.5 font-num text-xs text-[var(--dim)]">
              {WIDE_CATEGORIES.map(
                (c) =>
                  `${c.label}: ${fmtNum(run.countsExecuted[String(c.id)] ?? 0)}/${fmtNum(run.countsPlanned[String(c.id)] ?? 0)}`,
              ).join(" · ")}
            </p>
          </div>

          {(run.coin !== settings.coin ||
            run.timeframe !== settings.timeframe) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-[var(--dim)]">
                Run untuk {settings.coin} · {tfLabel(settings.timeframe)}{" "}
                belum ada.
              </span>
              <button
                type="button"
                onClick={startRun}
                disabled={advancing}
                className="rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-sm font-medium disabled:opacity-50"
              >
                Mulai untuk {settings.coin} · {tfLabel(settings.timeframe)}
              </button>
            </div>
          )}

          {run.status === "running" && (
            <div className="mt-3 flex gap-2">
              {!advancing ? (
                <button
                  type="button"
                  onClick={() => void advanceLoop(run.id, run.coin, run.timeframe)}
                  className="btn-primary rounded-md px-4 py-2 text-sm font-semibold"
                >
                  Lanjutkan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    stopRef.current = true;
                  }}
                  className="rounded-md border border-[var(--border-strong)] px-4 py-2 text-sm font-medium"
                >
                  Jeda
                </button>
              )}
              <span className="self-center text-xs text-[var(--dim)]">
                Jalan juga otomatis tiap ±5 menit di latar.
              </span>
            </div>
          )}
          {run.status === "error" && (
            <p className="mt-2 text-sm text-[var(--neg)]">
              {run.error ?? "Run berhenti karena error."}
            </p>
          )}

          {boardRun && boardData && (
            <>
              {run && boardRun.id !== run.id && (
                <p className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5 text-sm text-[var(--dim)]">
                  Hasil selesai terakhir: {boardRun.coin} ·{" "}
                  {tfLabel(boardRun.timeframe)} · {fmtDate(boardRun.createdAt)}{" "}
, run {run.coin} · {tfLabel(run.timeframe)} di atas masih
                  berjalan. Konfigurasi di bawah tetap bisa dibuka
                  History-nya dan dijadikan Dry Run.
                </p>
              )}
              <h3 className="mt-6 text-base font-semibold">
                Terbaik per jumlah indikator
              </h3>
              <div className="mt-2 space-y-1.5">
                {boardData.winners.map((w) => (
                  <p key={w.comboKey} className="text-sm">
                    <span className="text-[var(--dim)]">
                      {w.moduleCount >= 5
                        ? "5+ indikator: "
                        : `${w.moduleCount} indikator: `}
                    </span>
                    <span className="font-medium">
                      {entryName(w.modules, w.variants)}
                    </span>{" "}
                    <span className="text-[var(--dim)]">
                      · Keluar: {w.exit.short} ·{" "}
                    </span>
                    <span className={`font-num font-medium ${pnlClass(w.apr)}`}>
                      APR {pct(w.apr)}
                    </span>
                    <span className="text-[var(--dim)]">
                      {" "}
                      · {fmtNum(w.trades)} trade · DD {pct(w.maxDrawdown)}
                    </span>
                  </p>
                ))}
              </div>
              {boardRun.benchmark && (
                <p className="mt-2 text-sm text-[var(--dim)]">
                  Buy &amp; Hold {boardRun.coin}:{" "}
                  <span className={`font-num font-medium ${pnlClass(boardRun.benchmark.totalReturn)}`}>
                    {pct(boardRun.benchmark.totalReturn)}
                  </span>
                </p>
              )}
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium text-[var(--accent-strong)]">
                  Kurva ekuitas
                </summary>
                <div className="mt-2">
                  <CurveChart
                    winnerCurve={boardRun.winnerCurve}
                    benchmarkCurve={boardRun.benchmarkCurve}
                    winnerLabel="Konfigurasi terbaik"
                    benchLabel={`Buy & Hold ${boardRun.coin}`}
                  />
                  <ChartLegend
                    winnerLabel="Konfigurasi terbaik"
                    benchLabel={`Buy & Hold ${boardRun.coin}`}
                  />
                </div>
              </details>

              <div
                className="mt-5 flex flex-wrap gap-1.5"
                role="group"
                aria-label="Kategori jumlah indikator"
              >
                {WIDE_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCategory(c.id);
                      setVisibleCount(50);
                      setExpanded(null);
                    }}
                    aria-pressed={category === c.id}
                    className={`rounded-md border px-3 py-1.5 font-num text-sm ${
                      category === c.id
                        ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                        : "border-[var(--border)] bg-[var(--surface2)]"
                    }`}
                  >
                    {c.label} indikator
                  </button>
                ))}
              </div>
              {catData && (
                <p className="mt-2 text-sm text-[var(--dim)]">
                  Terbaik dari {fmtNum(catData.tested)} pasangan yang diuji
                  · {fmtNum(catData.storedTotal)} tersimpan
                  {category === 1 && !moduleFilter
                    ? " · kategori 1 tersimpan lengkap"
                    : ""}
                </p>
              )}
              {category === 1 && (
                <div
                  className="mt-2 flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Filter indikator tunggal"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setModuleFilter(null);
                      setVisibleCount(50);
                    }}
                    aria-pressed={moduleFilter === null}
                    className={`rounded-md border px-3 py-1.5 text-sm ${
                      moduleFilter === null
                        ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                        : "border-[var(--border)] bg-[var(--surface2)]"
                    }`}
                  >
                    Semua
                  </button>
                  {Object.keys(MODULE_LABELS).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setModuleFilter(moduleFilter === id ? null : id);
                        setVisibleCount(50);
                      }}
                      aria-pressed={moduleFilter === id}
                      className={`rounded-md border px-3 py-1.5 text-sm ${
                        moduleFilter === id
                          ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                          : "border-[var(--border)] bg-[var(--surface2)]"
                      }`}
                    >
                      {MODULE_LABELS[id]}
                    </button>
                  ))}
                </div>
              )}

              {catQuery.isPending ? (
                <p role="status" className="mt-3 text-sm text-[var(--dim)]">
                  Memuat kategori…
                </p>
              ) : boardRows.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--dim)]">
                  Tidak ada baris tersimpan untuk kategori ini.
                </p>
              ) : (
                <>
                  <div className="mt-3 max-h-[70vh] overflow-auto rounded-xl border border-[var(--border)]">
                    <table className="ledger-table text-sm">
                      <thead>
                        <tr>
                          <th scope="col" className={thCls}>#</th>
                          <th scope="col" className={thCls}>Konfigurasi</th>
                          <th scope="col" className={`${thCls} text-right`}>Total</th>
                          <th scope="col" className={`${thCls} text-right`}>APR</th>
                          <th scope="col" className={`${thCls} hidden text-right sm:table-cell`}>
                            Win rate
                          </th>
                          <th scope="col" className={`${thCls} hidden text-right md:table-cell`}>
                            Jumlah trade
                          </th>
                          <th scope="col" className={`${thCls} text-right`}>Max DD</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleRows.map((r, idx) => {
                          const isOpen = expanded === r.comboKey;
                          return [
                            <tr
                              key={r.comboKey}
                              className="border-b border-[var(--border)] last:border-b-0"
                              style={
                                idx === 0
                                  ? { boxShadow: "inset 2px 0 0 var(--accent)" }
                                  : undefined
                              }
                            >
                              <td className={`${tdCls} font-num text-[var(--dim)]`}>
                                {idx + 1}
                              </td>
                              <td className={tdCls}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpanded(isOpen ? null : r.comboKey)
                                  }
                                  aria-expanded={isOpen}
                                  className="block min-h-0 text-left font-medium"
                                >
                                  {entryName(r.modules, r.variants)}{" "}
                                  <span aria-hidden="true" className="text-[var(--dim)]">
                                    {isOpen ? "▾" : "▸"}
                                  </span>
                                </button>
                                <span className="block text-xs text-[var(--dim)]">
                                  {paramDetail(r.modules, r.variants)}
                                </span>
                                <span className="block text-xs text-[var(--dim)]">
                                  Keluar: {r.exit.short}
                                </span>
                              </td>
                              <td className={`${tdCls} text-right font-num font-medium ${pnlClass(r.totalReturn)}`}>
                                {pct(r.totalReturn)}
                              </td>
                              <td className={`${tdCls} text-right font-num ${pnlClass(r.apr)}`}>
                                {pct(r.apr)}
                              </td>
                              <td className={`${tdCls} hidden text-right font-num sm:table-cell`}>
                                {pctPlain(r.winRate)}
                              </td>
                              <td className={`${tdCls} hidden text-right font-num md:table-cell`}>
                                {fmtNum(r.trades)}
                              </td>
                              <td className={`${tdCls} text-right font-num text-[var(--neg)]`}>
                                {pct(r.maxDrawdown)}
                              </td>
                            </tr>,
                            isOpen ? (
                              <tr
                                key={`${r.comboKey}-detail`}
                                className="border-b border-[var(--border)] bg-[var(--surface2)]"
                              >
                                <td colSpan={7} className="px-3 py-3">
                                  <p className="text-sm">
                                    <span className="text-[var(--dim)]">Per tahun: </span>
                                    <YearLine row={r} />
                                  </p>
                                  <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                                    <strong className="text-[var(--pos)]">Masuk Long:</strong>{" "}
                                    {entryRuleSummary(r.modules, r.variants, "long")}
                                  </p>
                                  <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                                    <strong className="text-[var(--neg)]">Masuk Short:</strong>{" "}
                                    {entryRuleSummary(r.modules, r.variants, "short")}
                                  </p>
                                  <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                                    <strong className="text-[var(--text)]">Kapan keluar:</strong>{" "}
                                    {exitRuleSummary(r.exit)}
                                  </p>
                                  <p className="mt-1 font-num text-xs text-[var(--dim)]">
                                    Sharpe {num2(r.sharpe)} · ekuitas akhir{" "}
                                    {num2(r.finalEquity)}× dari modal awal ·
                                    kunci konfigurasi: {r.comboKey}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => void makeDryRun(r)}
                                    disabled={dryBusyKey === r.comboKey}
                                    className="mt-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium disabled:opacity-50"
                                  >
                                    {dryBusyKey === r.comboKey
                                      ? "Membuat Dry Run…"
                                      : "Jadikan Dry Run"}
                                  </button>
                                  <TradeHistory
                                    mode="wide"
                                    configKey={r.comboKey}
                                    timeframe={boardRun.timeframe}
                                  />
                                </td>
                              </tr>
                            ) : null,
                          ];
                        })}
                      </tbody>
                    </table>
                  </div>
                  {boardRows.length > visibleCount && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + 50)}
                      className="mt-3 rounded-md border border-[var(--border)] bg-[var(--surface2)] px-4 py-2 text-sm font-medium"
                    >
                      Tampilkan lebih banyak ({fmtNum(boardRows.length - visibleCount)} lagi)
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {error && (
        <div role="alert" className="mt-3 rounded-xl border border-[var(--neg)] px-3 py-2.5 [border-left:3px_solid_var(--neg)]">
          <p className="text-sm font-medium text-[var(--neg)]">{error}</p>
        </div>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm text-[var(--dim)]">
          {notice}
        </p>
      )}
    </div>
  );
}

function Top3View({ onOpenDryRun }: { onOpenDryRun?: () => void }) {
  const top3Query = useQuery({
    queryKey: ["top3"],
    queryFn: () => api.getTop3({}),
  });
  const [coinFilter, setCoinFilter] = useState<string>("all");
  const [tfFilter, setTfFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | "search" | "wide">(
    "all",
  );
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  if (top3Query.isPending) {
    return (
      <div role="status" aria-busy="true" className="py-4 text-sm text-[var(--dim)]">
        Memuat daftar Top 3 tersimpan…
      </div>
    );
  }
  if (top3Query.error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[var(--neg)] px-4 py-3 [border-left:3px_solid_var(--neg)]"
      >
        <p className="text-sm font-medium text-[var(--neg)]">
          Gagal memuat data Top 3.
        </p>
        <button
          type="button"
          onClick={() => top3Query.refetch()}
          className="mt-2 rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-sm"
        >
          Coba lagi
        </button>
      </div>
    );
  }

  const allGroups = top3Query.data?.groups ?? [];
  const groups = allGroups.filter(
    (g) =>
      (coinFilter === "all" || g.coin === coinFilter) &&
      (tfFilter === "all" || g.timeframe === tfFilter) &&
      (sourceFilter === "all" || g.source === sourceFilter),
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="top3-coin-select" className="block text-sm font-medium">
            Aset
          </label>
          <select
            id="top3-coin-select"
            value={coinFilter}
            onChange={(e) => setCoinFilter(e.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 text-base focus:border-[var(--accent)]"
          >
            <option value="all">Semua aset</option>
            {COINS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} · {c.fullName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="top3-tf-select" className="block text-sm font-medium">
            Timeframe
          </label>
          <select
            id="top3-tf-select"
            value={tfFilter}
            onChange={(e) => setTfFilter(e.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 text-base focus:border-[var(--accent)]"
          >
            <option value="all">Semua timeframe</option>
            {TIMEFRAME_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="top3-source-select" className="block text-sm font-medium">
            Sumber
          </label>
          <select
            id="top3-source-select"
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(e.target.value as "all" | "search" | "wide")
            }
            className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 text-base focus:border-[var(--accent)]"
          >
            <option value="all">Semua (Biasa &amp; Luas)</option>
            <option value="search">Pencarian Biasa</option>
            <option value="wide">Pencarian Luas</option>
          </select>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-5">
          <p className="text-sm font-medium">
            {allGroups.length === 0
              ? "Belum ada hasil Top 3 tersimpan."
              : "Tidak ada hasil untuk filter yang dipilih."}
          </p>
          <p className="mt-1 text-sm text-[var(--dim)]">
            {allGroups.length === 0
              ? "Jalankan Pencarian atau Pencarian Luas dulu, nanti 3 strategi terbaiknya otomatis muncul di sini."
              : "Ubah pilihan Aset, Timeframe, atau Sumber di atas."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <div
              key={`${g.source}:${g.coin}:${g.timeframe}`}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface2)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">
                    {g.coin} · {tfLabel(g.timeframe)}
                  </span>
                  <span className="rounded border border-[var(--border-strong)] px-2 py-0.5 text-xs text-[var(--dim)]">
                    {g.source === "search" ? "Pencarian" : "Pencarian Luas"}
                  </span>
                </div>
                <span className="text-xs text-[var(--dim)]">
                  Diperbarui {fmtDateTime(Date.parse(g.computedAt), true)}
                </span>
              </div>

              <div className="mt-3 divide-y divide-[var(--rowline)] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--inset)]">
                {g.items.map((item, idx) => {
                  const rowId = `${g.source}:${g.coin}:${g.timeframe}:${item.comboKey}`;
                  const isOpen = expandedKey === rowId;
                  return (
                    <div
                      key={item.comboKey}
                      className={
                        idx === 0 ? "[border-left:3px_solid_var(--accent)]" : ""
                      }
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedKey(isOpen ? null : rowId)
                        }
                        aria-expanded={isOpen}
                        className="flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left hover:bg-[var(--surface2)]"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span className="font-num text-sm text-[var(--dim)]">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold">
                              {entryName(item.modules, item.variants)}{" "}
                              <span
                                aria-hidden="true"
                                className="text-xs text-[var(--dim)]"
                              >
                                {isOpen ? "▾" : "▸"}
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-[var(--dim)]">
                              Keluar: {item.exit.short}
                            </p>
                            <div className="mt-1">
                              <YearLine row={item} />
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-baseline gap-3 font-num text-sm">
                          <span className={pnlClass(item.totalReturn)}>
                            {pct(item.totalReturn)}
                          </span>
                          <span className={`font-semibold ${pnlClass(item.apr)}`}>
                            {pct(item.apr)}
                          </span>
                        </div>
                      </button>

                      {isOpen && (
                        <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm">
                          <p>
                            <span className="text-[var(--dim)]">
                              Per tahun:{" "}
                            </span>
                            <YearLine row={item} />
                          </p>
                          <p className="mt-1.5">
                            <span className="text-[var(--dim)]">
                              Parameter:{" "}
                            </span>
                            {paramDetail(item.modules, item.variants)}
                          </p>
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--dim)]">
                            <strong className="text-[var(--pos)]">Masuk Long:</strong>{" "}
                            {entryRuleSummary(item.modules, item.variants, "long")}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                            <strong className="text-[var(--neg)]">Masuk Short:</strong>{" "}
                            {entryRuleSummary(item.modules, item.variants, "short")}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--dim)]">
                            <strong className="text-[var(--text)]">Kapan keluar:</strong>{" "}
                            {exitRuleSummary(item.exit)}
                          </p>
                          <p className="mt-1.5 font-num text-xs text-[var(--dim)]">
                            Sharpe {num2(item.sharpe)} · ekuitas akhir{" "}
                            {num2(item.finalEquity)}× dari modal awal · win rate{" "}
                            {pctPlain(item.winRate)} · {fmtNum(item.trades)}{" "}
                            trade · kunci konfigurasi: {item.comboKey}
                          </p>
                          <MakeDryRunButton
                            sourceKind={g.source}
                            sourceKey={item.comboKey}
                            coin={g.coin}
                            timeframe={g.timeframe}
                            onOpenDryRun={onOpenDryRun}
                          />
                          <TradeHistory
                            mode={g.source}
                            configKey={item.comboKey}
                            timeframe={g.timeframe}
                            coin={g.coin}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type Mode =
  | "pencarian"
  | "luas"
  | "demo"
  | "dryrun"
  | "top3";

const MODE_OPTIONS: { id: Mode; label: string }[] = [
  { id: "pencarian", label: "Pencarian" },
  { id: "luas", label: "Pencarian Luas" },
  { id: "demo", label: "Demo" },
  { id: "dryrun", label: "Dry Run" },
  { id: "top3", label: "Top 3" },
];

type RunSettings = {
  feePct: number;
  fundingPctPerDay: number;
  leverage: number;
  timeframe: Timeframe;
  coin: CoinId;
};

function Kesimpulan({ data }: { data: Snapshot }) {
  const run = data.run;
  const winner =
    data.results.length > 0
      ? [...data.results].sort((a, b) => b.apr - a.apr)[0]
      : undefined;
  return (
    <section
      aria-label="Kesimpulan"
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-4 [box-shadow:var(--card-shadow)]"
    >
      <h2 className="text-sm font-semibold">Ringkasan hasil terakhir</h2>
      <div className="mt-2 space-y-1.5 text-sm">
        {run && winner && (
          <p>
            <span className="text-[var(--dim)]">
              Pencarian {coinOfRun(run)} · {tfLabel(timeframeOf(run))}:{" "}
            </span>
            <span className="font-medium">
              {entryName(winner.modules, winner.variants)}
            </span>{" "}
            <span
              className={`font-num font-medium ${pnlClass(winner.totalReturn)}`}
            >
              {pct(winner.totalReturn)}
            </span>
            <span className="text-[var(--dim)]"> · DD </span>
            <span className="font-num text-[var(--neg)]">
              {pct(winner.maxDrawdown)}
            </span>
            <span className="text-[var(--dim)]">
              {" "}
              · {fmtNum(winner.trades)} trade
            </span>
          </p>
        )}
        <p className="text-xs text-[var(--dim)]">
          Backtest historis · Dry Run = uang virtual
        </p>
      </div>
    </section>
  );
}

type ModeInfo = {
  purpose: string;
  coin: boolean;
  timeframe: boolean;
  costs: boolean;
  needsRun: boolean;
};

const MODE_INFO: Record<Mode, ModeInfo> = {
  pencarian: {
    purpose:
      "Cari kombinasi indikator dan aturan keluar terbaik untuk satu aset.",
    coin: true,
    timeframe: true,
    costs: true,
    needsRun: false,
  },
  luas: {
    purpose:
      "Cari lebih dalam dengan grid parameter penuh. Hasil dipapar per jumlah indikator.",
    coin: true,
    timeframe: true,
    costs: true,
    needsRun: false,
  },
  demo: {
    purpose: "Putar ulang trade tersimpan di atas modal virtual.",
    coin: false,
    timeframe: false,
    costs: false,
    needsRun: false,
  },
  dryrun: {
    purpose: "Forward test dengan uang virtual, berjalan terus ke depan.",
    coin: false,
    timeframe: false,
    costs: false,
    needsRun: false,
  },
  top3: {
    purpose:
      "Papan permanen 3 strategi terbaik dari setiap Pencarian & Pencarian Luas yang pernah dijalankan.",
    coin: false,
    timeframe: false,
    costs: false,
    needsRun: false,
  },
};

const MODE_GROUPS: { id: string; label: string; hint: string; ids: Mode[] }[] =
  [
    {
      id: "cari",
      label: "1. Cari",
      hint: "Temukan strategi dari data historis.",
      ids: ["pencarian", "luas"],
    },
    {
      id: "simulasi",
      label: "2. Simulasi",
      hint: "Jalankan strategi dengan uang virtual.",
      ids: ["demo", "dryrun"],
    },
    {
      id: "top3",
      label: "Top 3",
      hint: "Arsip permanen 3 strategi terbaik per aset & timeframe.",
      ids: ["top3"],
    },
  ];

export function App() {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<RunSettings>({
    feePct: 0.05,
    fundingPctPerDay: 0.02,
    leverage: 1,
    timeframe: "15m",
    coin: "SOL",
  });
  const [hasPickedAssetTf, setHasPickedAssetTf] = useState(false);
  const snapshot = useQuery({
    queryKey: hasPickedAssetTf
      ? ["latest", settings.coin, settings.timeframe]
      : ["latest", "initial"],
    queryFn: () =>
      api.getLatest(
        hasPickedAssetTf
          ? { coin: settings.coin, timeframe: settings.timeframe }
          : {},
      ),
  });
  const [mode, setMode] = useState<Mode>("pencarian");
  const [showInfo, setShowInfo] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  const updateSnapshotCache = (data: Snapshot) => {
    const key = hasPickedAssetTf
      ? ["latest", settings.coin, settings.timeframe]
      : ["latest", "initial"];
    queryClient.setQueryData(key, data);
    queryClient.setQueryData(
      ["latest", settings.coin, settings.timeframe],
      data,
    );
  };

  // Keep the coin picker in sync with the stored run when it first
  // loads (or a new run lands), without overriding a coin the user is
  // in the middle of picking for the next run.
  const seenRunId = useRef<number | null>(null);
  const loadedRun = snapshot.data?.run ?? null;
  useEffect(() => {
    if (loadedRun && seenRunId.current !== loadedRun.id) {
      seenRunId.current = loadedRun.id;
      const c = coinOfRun(loadedRun);
      const tf = timeframeOf(loadedRun);
      setSettings((s) =>
        s.coin === c && s.timeframe === tf ? s : { ...s, coin: c, timeframe: tf },
      );
    }
  }, [loadedRun]);

  const runMutation = useMutation({
    mutationFn: async () =>
      await api.runBacktest({
        feePct: settings.feePct,
        fundingPctPerDay: settings.fundingPctPerDay,
        leverage: settings.leverage,
        timeframe: settings.timeframe,
        coin: settings.coin,
      }),
    onSuccess: (data) => {
      setRunError(null);
      updateSnapshotCache(data);
      queryClient.invalidateQueries({ queryKey: ["top3"] });
    },
    onError: (e) => {
      setRunError(
        e instanceof Error
          ? e.message
          : "Backtest gagal dijalankan. Coba lagi.",
      );
    },
  });


  const data = snapshot.data;
  const run = data?.run ?? null;
  const results = data?.results ?? [];

  const anyRunning = runMutation.isPending;

  const activeError = mode === "pencarian" ? runError : null;

  const runningLabel = "Menjalankan pencarian…";

  const runLabel = `Jalankan pencarian · ${settings.coin} · ${tfLabel(settings.timeframe)}`;

  function handleRun() {
    if (mode === "pencarian") runMutation.mutate();
  }

  const info = MODE_INFO[mode];
  const activeGroup = MODE_GROUPS.find((g) => g.ids.includes(mode))!;
  const canRun = mode === "pencarian";
  const stale =
    !!run &&
    (coinOfRun(run) !== settings.coin ||
      (info.timeframe && timeframeOf(run) !== settings.timeframe));
  const nextStep: { id: Mode; label: string } | null =
    activeGroup.id === "cari"
      ? { id: "dryrun", label: "Lanjut ke Simulasi: Dry Run" }
      : null;

  const emptyNote = "Belum ada hasil pencarian.";

  const emptyBlock = (
    <div className="rounded-2xl border border-dashed border-[var(--border-strong)] px-4 py-5">
      <p className="text-sm font-medium">Belum ada hasil untuk mode ini.</p>
      <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
        {emptyNote}
      </p>
      {canRun && (
        <button
          type="button"
          onClick={handleRun}
          disabled={anyRunning || (info.needsRun && !run)}
          className="mt-3 rounded-md border border-[var(--border)] bg-[var(--surface2)] px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          {anyRunning ? runningLabel : runLabel}
        </button>
      )}
    </div>
  );


  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-5xl bg-[var(--surface)] px-4 pb-12 pt-5 sm:my-4 sm:rounded-2xl sm:border sm:border-[var(--border)] sm:px-6 sm:[box-shadow:var(--card-shadow)]">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold">Backtest strategi futures</h1>
            <p className="mt-0.5 text-sm text-[var(--dim)]">
              Cari strategi dari data historis, lalu simulasikan dengan uang
              virtual. Hasil run tersimpan otomatis.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            aria-pressed={showInfo}
            className={`rounded-md border px-4 py-2 text-sm font-semibold ${
              showInfo
                ? "border-[var(--accent)] bg-[var(--surface2)]"
                : "border-[var(--border)]"
            }`}
          >
            Info
          </button>
        </header>

        {showInfo ? (
          <div className="mt-4">
            <InfoPanel onClose={() => setShowInfo(false)} />
          </div>
        ) : (
          <>
        <div className="mt-4">
          {snapshot.isPending && (
            <div role="status" aria-busy="true" className="border-t-2 border-[var(--rule)] pt-4">
              <p className="text-sm font-medium">Memuat…</p>
              <div aria-hidden="true" className="mt-3 space-y-2">
                <div className="h-3 w-3/4 rounded bg-[var(--surface2)]" />
                <div className="h-3 w-1/2 rounded bg-[var(--surface2)]" />
                <div className="h-3 w-2/3 rounded bg-[var(--surface2)]" />
              </div>
            </div>
          )}
          {snapshot.error && (
            <div role="alert" className="rounded-2xl border border-[var(--neg)] px-4 py-4 [border-left:3px_solid_var(--neg)]">
              <p className="text-sm font-semibold text-[var(--neg)]">
                Hasil tersimpan gagal dimuat.
              </p>
              <p className="mt-1 text-sm text-[var(--dim)]">
                Coba muat lagi.
              </p>
              <button
                type="button"
                onClick={() => snapshot.refetch()}
                className="mt-3 rounded-md border border-[var(--border-strong)] px-4 py-2 text-sm font-medium"
              >
                Coba muat lagi
              </button>
            </div>
          )}
          {data && <Kesimpulan data={data} />}
        </div>

        <nav
          aria-label="Pilih mode"
          className="mt-6 border-t border-[var(--border-strong)] pt-4"
        >
          <div
            role="group"
            aria-label="Tahap kerja"
            className="grid grid-cols-3 gap-1 rounded-md border border-[var(--border)] p-1"
          >
            {MODE_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  if (g.id !== activeGroup.id) setMode(g.ids[0]!);
                }}
                aria-pressed={g.id === activeGroup.id}
                className={`rounded px-2 py-2 text-sm ${
                  g.id === activeGroup.id
                    ? "bg-[var(--surface3)] font-semibold"
                    : "text-[var(--dim)]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-[var(--dim)]">{activeGroup.hint}</p>
          {activeGroup.ids.length > 1 && (
            <div
              role="group"
              aria-label="Mode"
              className="mt-2 flex flex-wrap gap-1.5"
            >
              {activeGroup.ids.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMode(id)}
                  aria-pressed={mode === id}
                  className={`rounded-md border px-3 py-2 text-sm ${
                    mode === id
                      ? "border-[var(--accent)] bg-[var(--surface2)] font-semibold"
                      : "border-[var(--border)] text-[var(--dim)]"
                  }`}
                >
                  {MODE_OPTIONS.find((o) => o.id === id)?.label}
                </button>
              ))}
            </div>
          )}
        </nav>

        <section
          aria-label="Pengaturan"
          className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-4"
        >
          <p className="text-sm leading-relaxed">{info.purpose}</p>

          {(info.coin || info.timeframe) && (
            <div
              className={`mt-3 grid gap-3 ${
                info.coin && info.timeframe ? "sm:grid-cols-2" : ""
              }`}
            >
              {info.coin && (
                <div>
                  <label
                    htmlFor="coin-select"
                    className="block text-sm font-medium"
                  >
                    Aset
                  </label>
                  <select
                    id="coin-select"
                    value={settings.coin}
                    onChange={(e) => {
                      setHasPickedAssetTf(true);
                      setSettings({
                        ...settings,
                        coin: e.target.value as CoinId,
                      });
                    }}
                    className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--inset)] px-2.5 py-2 text-base focus:border-[var(--accent)]"
                  >
                    {COINS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id} · {c.fullName}
                        {c.lateLaunch ? ` (data sejak ${c.launchLabel})` : ""}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-[var(--dim)]">
                    {coinMeta(settings.coin).gold
                      ? "XAUUSD: PAXG (2023–Nov 2025) + XAUUSDT Futures (Des 2025–)"
                      : coinMeta(settings.coin).noCoinbase
                        ? "TRX via arsip Binance · sejak 2023"
                        : coinMeta(settings.coin).hyperliquid
                          ? "HYPE sejak Des 2024"
                          : coinMeta(settings.coin).lateLaunch
                            ? `Sejak ${coinMeta(settings.coin).launchLabel ?? "Mei 2023"}`
                            : "Sejak Jan 2023"}
                  </p>
                </div>
              )}
              {info.timeframe && (
                <div>
                  <span className="block text-sm font-medium" id="tf-label">
                    Timeframe
                  </span>
                  <div
                    className="mt-1 grid grid-cols-3 gap-1 rounded-md border border-[var(--border)] p-1"
                    role="group"
                    aria-labelledby="tf-label"
                  >
                    {TIMEFRAME_OPTIONS.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setHasPickedAssetTf(true);
                          setSettings({ ...settings, timeframe: o.id });
                        }}
                        aria-pressed={settings.timeframe === o.id}
                        className={`rounded px-2 py-2 text-sm font-medium ${
                          settings.timeframe === o.id
                            ? "bg-[var(--surface3)] font-semibold"
                            : "text-[var(--dim)]"
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {info.costs && (
            <details className="mt-3 rounded-md border border-[var(--border)] bg-[var(--inset)]">
              <summary className="cursor-pointer px-3 py-2 text-sm text-[var(--dim)]">
                Asumsi biaya:{" "}
                <span className="font-num text-[var(--text)]">
                  fee {settings.feePct}% · funding {settings.fundingPctPerDay}
                  %/hari · {settings.leverage}×
                </span>
              </summary>
              <div className="grid grid-cols-3 gap-3 px-3 pb-3 pt-1">
                <div>
                  <label
                    htmlFor="fee-input"
                    className="block text-sm font-medium"
                  >
                    Fee per sisi (%)
                  </label>
                  <input
                    id="fee-input"
                    {...FIELDS.runBacktest.feePct}
                    inputMode="decimal"
                    value={settings.feePct}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        feePct: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-num text-base focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="funding-input"
                    className="block text-sm font-medium"
                  >
                    Funding /hari (%)
                  </label>
                  <input
                    id="funding-input"
                    {...FIELDS.runBacktest.fundingPctPerDay}
                    inputMode="decimal"
                    value={settings.fundingPctPerDay}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        fundingPctPerDay: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-num text-base focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lev-select"
                    className="block text-sm font-medium"
                  >
                    Leverage
                  </label>
                  <select
                    id="lev-select"
                    value={settings.leverage}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        leverage: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-num text-base focus:border-[var(--accent)]"
                  >
                    {[1, 2, 3, 5, 10].map((l) => (
                      <option key={l} value={l}>
                        {l}×
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </details>
          )}

          {info.needsRun && !run && (
            <p className="mt-3 text-sm text-[var(--warn)]">
              Belum ada hasil Pencarian. Jalankan mode Pencarian dulu di tahap
              1.
            </p>
          )}

          {canRun && (
            <button
              type="button"
              onClick={handleRun}
              disabled={
                anyRunning ||
                (info.needsRun && !run)
              }
              className="btn-primary mt-4 w-full rounded-md px-4 py-3 text-base font-semibold disabled:opacity-50"
            >
              {anyRunning ? runningLabel : runLabel}
            </button>
          )}
          {activeError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-[var(--neg)] px-3 py-2.5 [border-left:3px_solid_var(--neg)]"
            >
              <p className="text-sm font-medium text-[var(--neg)]">
                Run terakhir gagal: {activeError}
              </p>
              <p className="mt-0.5 text-sm text-[var(--dim)]">
                Hasil sebelumnya tidak berubah.
              </p>
              <button
                type="button"
                onClick={handleRun}
                disabled={anyRunning}
                className="mt-2 rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-sm font-medium disabled:opacity-50"
              >
                Coba lagi
              </button>
            </div>
          )}
        </section>


        <section
          aria-label="Hasil mode aktif"
          className="mt-6 border-t border-[var(--border-strong)] pt-4"
        >
          <h2 className="text-base font-semibold">
            {MODE_OPTIONS.find((o) => o.id === mode)?.label}
          </h2>
          {run && info.coin && stale && (
            <p
              role="status"
              className="mt-2 rounded-md border border-[var(--warn)] px-3 py-2 text-sm"
            >
              Hasil di bawah masih milik {coinOfRun(run)} ·{" "}
              {tfLabel(timeframeOf(run))}. Pilihan Anda sekarang {settings.coin}{" "}
              · {tfLabel(settings.timeframe)}: jalankan lagi untuk memperbarui.
            </p>
          )}
          {run && !anyRunning && nextStep && (
            <button
              type="button"
              onClick={() => setMode(nextStep.id)}
              className="mt-3 rounded-md border border-[var(--border-strong)] px-3 py-2 text-sm font-medium"
            >
              {nextStep.label}
            </button>
          )}
          <div className="mt-2">
            {anyRunning && (
              <p role="status" className="mb-3 border-b border-[var(--border)] pb-2 text-sm text-[var(--dim)]">
                {runningLabel}
              </p>
            )}
            {(() => {
              const served = data?.cache.served ?? null;
              const matches =
                served &&
                served.mode === "search" && mode === "pencarian";
              if (!served || !matches) return null;
              return (
                <p className="mb-3 border-b border-[var(--border)] pb-2 text-xs text-[var(--dim)]">
                  {served.fromCache ? "Hasil tersimpan" : "Dihitung baru"} ·
                  dihitung {fmtDateTime(Date.parse(served.computedAt), true)}{" "}
                  · data s.d. {served.lastDate} (
                  {fmtNum(served.candleCount)} candle)
                </p>
              );
            })()}
            {mode === "pencarian" &&
              (run && results.length > 0 ? (
                <SearchResults
                  run={run}
                  results={results}
                  onOpenDryRun={() => setMode("dryrun")}
                />
              ) : (
                emptyBlock
              ))}
            {mode === "luas" && <WideSection settings={settings} />}
            {mode === "demo" && <DemoMode data={data} />}
            {mode === "dryrun" && <DryRunMode data={data} />}
            {mode === "top3" && <Top3View onOpenDryRun={() => setMode("dryrun")} />}
          </div>
        </section>

          </>
        )}
      </main>
    </div>
  );
}
