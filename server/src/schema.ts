// Drizzle schema for FutureSol Bot.
//
// One backtest run = one row in backtest_runs (metadata, settings,
// benchmark, and the two equity curves as JSON) plus one row per tested
// indicator combination in strategy_results. A new run replaces the old
// snapshot entirely; history of past runs is not kept.

import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const backtestRuns = sqliteTable("backtest_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runAt: integer("run_at", { mode: "timestamp_ms" }).notNull(),
  source: text("source").notNull(),
  candleCount: integer("candle_count").notNull(),
  firstDate: text("first_date").notNull(),
  lastDate: text("last_date").notNull(),
  combosTested: integer("combos_tested").notNull(),
  settingsJson: text("settings_json").notNull(),
  searchJson: text("search_json").notNull().default("{}"),
  benchmarkJson: text("benchmark_json").notNull(),
  winnerCurveJson: text("winner_curve_json").notNull(),
  benchmarkCurveJson: text("benchmark_curve_json").notNull(),
});

// One cross-asset validation run = one row per asset (11 rows), all
// sharing the same run metadata (source asset, the exact configuration
// under test, timeframe, cost settings) denormalized onto each row.
// The whole set is replaced on every validation run, and cleared
// whenever a new strategy search replaces the main snapshot (the
// configuration under test no longer exists in that snapshot).
export const crossValidationResults = sqliteTable("cross_validation_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runAt: integer("run_at", { mode: "timestamp_ms" }).notNull(),
  sourceCoin: text("source_coin").notNull(),
  timeframe: text("timeframe").notNull(),
  modulesJson: text("modules_json").notNull(),
  variantsJson: text("variants_json").notNull().default("{}"),
  exitJson: text("exit_json").notNull().default("{}"),
  settingsJson: text("settings_json").notNull(),
  coin: text("coin").notNull(),
  source: text("source").notNull().default(""),
  candleCount: integer("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret_2023").notNull().default(0),
  ret2024: real("ret_2024").notNull().default(0),
  ret2025: real("ret_2025").notNull().default(0),
  ret2026: real("ret_2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0),
  benchmarkTotal: real("benchmark_total").notNull().default(0),
  yearsPositive: integer("years_positive").notNull().default(0),
  yearsWithData: integer("years_with_data").notNull().default(0),
  yearsListJson: text("years_list_json").notNull().default("[]"),
  passed: integer("passed").notNull().default(0),
  error: text("error"),
});

// One run of the alternative strategy families (grid + funding/basis)
// = one row per tested configuration of each family, all sharing the
// same run metadata (asset, timeframe, cost settings) denormalized
// onto each row — the same pattern as cross_validation_results. The
// whole set is replaced on every families run. The families are
// independent of the indicator-search snapshot (they carry their own
// asset/timeframe), so a new indicator search does NOT clear them.
// The winner's equity curve (and the benchmark curve) are stored only
// on the winning row of each family; other rows leave them empty.
export const familyResults = sqliteTable("family_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runAt: integer("run_at", { mode: "timestamp_ms" }).notNull(),
  family: text("family").notNull(), // "grid" | "basis"
  coin: text("coin").notNull(),
  timeframe: text("timeframe").notNull(),
  source: text("source").notNull().default(""),
  fundingSource: text("funding_source").notNull().default(""),
  candleCount: integer("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  settingsJson: text("settings_json").notNull(),
  configKey: text("config_key").notNull(),
  label: text("label").notNull().default(""),
  short: text("short").notNull().default(""),
  paramsJson: text("params_json").notNull().default("{}"),
  statsJson: text("stats_json").notNull().default("{}"),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret_2023").notNull().default(0),
  ret2024: real("ret_2024").notNull().default(0),
  ret2025: real("ret_2025").notNull().default(0),
  ret2026: real("ret_2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0),
  benchmarkTotal: real("benchmark_total").notNull().default(0),
  winnerCurveJson: text("winner_curve_json").notNull().default(""),
  benchmarkCurveJson: text("benchmark_curve_json").notNull().default(""),
});

// One combined-portfolio run = one row per capital-allocation preset
// (4 rows), all sharing the same run metadata (asset, timeframe, cost
// settings, and the three legs under test: basis winner, grid winner,
// and the current search snapshot's winning trend configuration)
// denormalized onto each row — the same pattern as family_results.
// The legs' standalone metrics and equity curves are stored only on
// the first preset's row (legs_json); every row carries its own
// combined equity curve. The whole set is replaced on every portfolio
// run, and cleared whenever a new strategy search replaces the main
// snapshot (the trend leg's configuration no longer exists there).
export const portfolioResults = sqliteTable("portfolio_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runAt: integer("run_at", { mode: "timestamp_ms" }).notNull(),
  coin: text("coin").notNull(),
  timeframe: text("timeframe").notNull(),
  source: text("source").notNull().default(""),
  fundingSource: text("funding_source").notNull().default(""),
  candleCount: integer("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  settingsJson: text("settings_json").notNull(),
  trendSourceCoin: text("trend_source_coin").notNull().default(""),
  trendSourceTimeframe: text("trend_source_timeframe").notNull().default(""),
  basisError: text("basis_error"),
  presetKey: text("preset_key").notNull(),
  presetLabel: text("preset_label").notNull().default(""),
  weightsJson: text("weights_json").notNull().default("{}"),
  legsJson: text("legs_json").notNull().default("[]"),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret_2023").notNull().default(0),
  ret2024: real("ret_2024").notNull().default(0),
  ret2025: real("ret_2025").notNull().default(0),
  ret2026: real("ret_2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0),
  benchmarkTotal: real("benchmark_total").notNull().default(0),
  yearsPositive: integer("years_positive").notNull().default(0),
  yearsWithData: integer("years_with_data").notNull().default(0),
  curveJson: text("curve_json").notNull().default(""),
  benchmarkCurveJson: text("benchmark_curve_json").notNull().default(""),
});

// One selective-mode run = one row per tested configuration (top 20
// stored), all sharing the same run metadata (asset, daily-entry cap,
// cost settings, 1h entry source + daily regime source) denormalized
// onto each row — the same pattern as family_results. The whole set is
// replaced on every selective run. The mode is independent of the
// indicator-search snapshot (it runs its own search on 1h candles
// gated by the daily regime), so a new indicator search does NOT
// clear it. The winner's equity curve (and the benchmark curve) are
// stored only on the winning row; that row's stats_json additionally
// carries the same configuration replayed WITHOUT the gate and cap
// (plainApr/plainTotalReturn/plainTrades/plainMaxDrawdown) so the UI
// can show what the gate and the cap actually changed.
export const selectiveResults = sqliteTable("selective_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runAt: integer("run_at", { mode: "timestamp_ms" }).notNull(),
  coin: text("coin").notNull(),
  maxPerDay: integer("max_per_day").notNull().default(3),
  configsTested: integer("configs_tested").notNull().default(0),
  source: text("source").notNull().default(""),
  dailySource: text("daily_source").notNull().default(""),
  candleCount: integer("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  settingsJson: text("settings_json").notNull(),
  comboKey: text("combo_key").notNull(),
  modulesJson: text("modules_json").notNull(),
  variantsJson: text("variants_json").notNull().default("{}"),
  exitJson: text("exit_json").notNull().default("{}"),
  statsJson: text("stats_json").notNull().default("{}"),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret_2023").notNull().default(0),
  ret2024: real("ret_2024").notNull().default(0),
  ret2025: real("ret_2025").notNull().default(0),
  ret2026: real("ret_2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0),
  benchmarkTotal: real("benchmark_total").notNull().default(0),
  winnerCurveJson: text("winner_curve_json").notNull().default(""),
  benchmarkCurveJson: text("benchmark_curve_json").notNull().default(""),
});

// One dry-run (forward paper) run = one row. The virtual wallet is
// persistent: balance, open position, closed trades, evaluation log,
// and equity snapshots all live in JSON columns on the row and survive
// restarts. There are NO exchange credentials and NO order endpoints
// anywhere in the dry-run code — it is a forward simulation only.
export const dryrunRuns = sqliteTable("dryrun_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  status: text("status").notNull().default("running"), // "running" | "stopped"
  sourceKind: text("source_kind").notNull(), // "search" | "selective" | "grid" | "basis"
  sourceKey: text("source_key").notNull().default(""),
  sourceLabel: text("source_label").notNull().default(""),
  coin: text("coin").notNull(),
  timeframe: text("timeframe").notNull(),
  configJson: text("config_json").notNull().default("{}"),
  settingsJson: text("settings_json").notNull().default("{}"),
  initialCapital: real("initial_capital").notNull().default(1000),
  positionSizePct: real("position_size_pct").notNull().default(100),
  compounding: integer("compounding").notNull().default(1),
  balance: real("balance").notNull().default(1000),
  lastCandleT: integer("last_candle_t").notNull().default(0),
  lastPrice: real("last_price").notNull().default(0),
  nextEvalAt: integer("next_eval_at").notNull().default(0),
  evalCount: integer("eval_count").notNull().default(0),
  positionJson: text("position_json").notNull().default(""),
  tradesJson: text("trades_json").notNull().default("[]"),
  evaluationsJson: text("evaluations_json").notNull().default("[]"),
  equityCurveJson: text("equity_curve_json").notNull().default("[]"),
  stateJson: text("state_json").notNull().default("{}"),
  backtestApr: real("backtest_apr").notNull().default(0),
  backtestTotal: real("backtest_total").notNull().default(0),
  backtestTrades: integer("backtest_trades").notNull().default(0),
});

// One wide-search ("Pencarian Luas") run = one row. The run is
// executed in resumable chunks: the deterministic generator's cursor
// (cursor_entry), the executed/planned pair counters, the calibration
// measurement, and the per-category counts all persist on the row, so
// a run survives runtime restarts and can be continued by any later
// advance call. stage: "main" (enumerating; on the full window for
// stage_mode "single", on the 2023–2024 window for stage_mode "two")
// → "B" (two-stage only: re-evaluating stage-A survivors on the full
// window) → "done". The old staged search's tables are never touched
// by this mode.
export const wideRuns = sqliteTable("wide_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  status: text("status").notNull().default("running"), // "running" | "done" | "error"
  stage: text("stage").notNull().default("main"), // "main" | "B" | "done"
  stageMode: text("stage_mode").notNull().default(""), // "" | "single" | "two"
  coin: text("coin").notNull(),
  timeframe: text("timeframe").notNull(),
  settingsJson: text("settings_json").notNull().default("{}"),
  source: text("source").notNull().default(""),
  candleCount: integer("candle_count").notNull().default(0),
  firstDate: text("first_date").notNull().default(""),
  lastDate: text("last_date").notNull().default(""),
  combosPlanned: integer("combos_planned").notNull().default(0),
  combosExecuted: integer("combos_executed").notNull().default(0),
  combosStageA: integer("combos_stage_a").notNull().default(0),
  combosStageB: integer("combos_stage_b").notNull().default(0),
  cursorEntry: integer("cursor_entry").notNull().default(0),
  cursorCandidate: integer("cursor_candidate").notNull().default(0),
  calibrationJson: text("calibration_json").notNull().default(""),
  countsJson: text("counts_json").notNull().default("{}"),
  benchmarkJson: text("benchmark_json").notNull().default(""),
  winnerCurveJson: text("winner_curve_json").notNull().default(""),
  benchmarkCurveJson: text("benchmark_curve_json").notNull().default(""),
  error: text("error"),
});

// Wide-search results, stored PER CATEGORY of indicator count
// (category 1..4 = exact size, 5 = sizes 5–9) — never one global
// board. Category 1 stores EVERY evaluated configuration; categories
// 2/3/4/5+ store the top 200 by APR with a per-exit-family cap.
// stage is "a" for two-stage stage-A survivors awaiting full-window
// re-evaluation, "final" for finished rows. Row format (comboKey,
// modules, variants, exit object, metrics) matches strategy_results
// so Demo / Dry Run / getTrades read them unchanged.
export const wideResults = sqliteTable("wide_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runId: integer("run_id").notNull(),
  stage: text("stage").notNull().default("final"), // "a" | "final"
  category: integer("category").notNull().default(1),
  comboKey: text("combo_key").notNull(),
  modulesJson: text("modules_json").notNull(),
  variantsJson: text("variants_json").notNull().default("{}"),
  exitKey: text("exit_key").notNull().default("flip"),
  exitJson: text("exit_json").notNull().default("{}"),
  exitFamily: text("exit_family").notNull().default(""),
  moduleCount: integer("module_count").notNull(),
  totalReturn: real("total_return").notNull().default(0),
  apr: real("apr").notNull().default(0),
  ret2023: real("ret2023").notNull().default(0),
  ret2024: real("ret2024").notNull().default(0),
  ret2025: real("ret2025").notNull().default(0),
  ret2026: real("ret2026").notNull().default(0),
  maxDrawdown: real("max_drawdown").notNull().default(0),
  winRate: real("win_rate").notNull().default(0),
  trades: integer("trades").notNull().default(0),
  sharpe: real("sharpe").notNull().default(0),
  finalEquity: real("final_equity").notNull().default(0),
});

// Persistent backtest-result cache (feature: hasil tersimpan). One
// row = one servable result unit keyed by a deterministic SHA-256
// over the canonical request (engine version, mode, asset, timeframe,
// fully-decoded configuration + exit, cost settings, and the data
// fingerprint of the exact candle series used). The classic modes'
// snapshot tables stay the display layer; this table sits UNDER the
// run* actions and answers "was this exact result already computed on
// this exact data?" before the engine runs. Rows are additive only —
// no existing table is altered by this feature, and dry-run rows are
// never read or written here (dry runs never use the backtest cache).
// Retention: at most 3 distinct data fingerprints per
// (mode, coin, timeframe); equity curves live only on header rows.
export const backtestCache = sqliteTable("backtest_cache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cacheKey: text("cache_key").notNull().unique(),
  mode: text("mode").notNull(), // "search" | "crossvalidation" | "families" | "portfolio" | "selective" | "trades"
  coin: text("coin").notNull().default(""),
  timeframe: text("timeframe").notNull().default(""),
  configKey: text("config_key"), // comboKey/configKey; null for whole-request header rows
  configJson: text("config_json").notNull().default("{}"),
  settingsJson: text("settings_json").notNull().default("{}"),
  fingerprint: text("fingerprint").notNull().default(""),
  resultJson: text("result_json").notNull().default(""),
  computedAt: integer("computed_at", { mode: "timestamp_ms" }).notNull(),
  engineVersion: text("engine_version").notNull().default(""),
  hitCount: integer("hit_count").notNull().default(0),
  lastHitAt: integer("last_hit_at", { mode: "timestamp_ms" }),
});

export const strategyResults = sqliteTable("strategy_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runId: integer("run_id").notNull(),
  comboKey: text("combo_key").notNull(),
  modulesJson: text("modules_json").notNull(),
  variantsJson: text("variants_json").notNull().default("{}"),
  exitKey: text("exit_key").notNull().default("flip"),
  exitJson: text("exit_json").notNull().default("{}"),
  moduleCount: integer("module_count").notNull(),
  totalReturn: real("total_return").notNull(),
  apr: real("apr").notNull(),
  ret2023: real("ret_2023").notNull(),
  ret2024: real("ret_2024").notNull(),
  ret2025: real("ret_2025").notNull(),
  ret2026: real("ret_2026").notNull(),
  maxDrawdown: real("max_drawdown").notNull(),
  winRate: real("win_rate").notNull(),
  trades: integer("trades").notNull(),
  sharpe: real("sharpe").notNull(),
  finalEquity: real("final_equity").notNull(),
});
