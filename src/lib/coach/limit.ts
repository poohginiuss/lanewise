import "server-only";
import { COACH_MODEL, NOTES_MODEL } from "./schema";

/*
  The guards between a public GET page and an OpenAI bill: a concurrency cap,
  a per-client token bucket and a daily ceiling in dollars. None of them throw
  and none of them are automatic — a cache hit costs nothing, so the caller
  decides which guards a request has to pass before it spends money.
*/

/** Live generations allowed at once, process-wide. */
const MAX_LIVE = 4;
/** Cold generations per client per hour, and the time one token takes to come back. */
const PER_HOUR = 10;
const REFILL_MS = 3_600_000 / PER_HOUR;
/** Clients remembered at once; past this the least recently seen one is dropped. */
const MAX_CLIENTS = 5_000;
const DEFAULT_DAILY_USD = 5;

/** Published USD per million tokens: fresh input · cached input · output. */
export const MODEL_RATES: Record<string, { input: number; cached: number; output: number }> = {
  [COACH_MODEL]: { input: 2, cached: 0.2, output: 12 },
  [NOTES_MODEL]: { input: 0.2, cached: 0.02, output: 1.2 },
};

/** `input` counts every prompt token, `cached` the subset OpenAI served from its cache. */
export interface TokenUsage {
  input: number;
  cached?: number;
  output: number;
}

interface Bucket {
  tokens: number;
  updated: number;
}

/* Plain data only, so the counters survive a dev hot reload. */
const store = globalThis as typeof globalThis & {
  __coachLimits?: { live: number; clients: Map<string, Bucket>; spentUsd: number; day: string };
};
const state = (store.__coachLimits ??= { live: 0, clients: new Map(), spentUsd: 0, day: "" });

/** True if a slot was taken — the caller must then release it in a `finally`. */
export function takeCoachSlot(): boolean {
  if (state.live >= MAX_LIVE) return false;
  state.live += 1;
  return true;
}

/** Clamped at zero: a double release must not hand out a free slot. */
export function releaseCoachSlot() {
  state.live = Math.max(0, state.live - 1);
}

/** `clientKey` is whatever identifies the caller — an IP, or a header the proxy sets. */
export function allowGeneration(clientKey: string): { ok: true } | { ok: false; retryAfter: number } {
  const now = Date.now();
  const bucket = state.clients.get(clientKey) ?? { tokens: PER_HOUR, updated: now };
  // Continuous refill: no sweeper timer, and waiting always earns credit.
  bucket.tokens = Math.min(PER_HOUR, bucket.tokens + (now - bucket.updated) / REFILL_MS);
  bucket.updated = now;

  const allowed = bucket.tokens >= 1;
  if (allowed) bucket.tokens -= 1;

  // Re-insert so Map order doubles as least-recently-used order, and the
  // client evicted under pressure is the one that stopped asking.
  state.clients.delete(clientKey);
  state.clients.set(clientKey, bucket);
  if (state.clients.size > MAX_CLIENTS) state.clients.delete(state.clients.keys().next().value!);

  if (allowed) return { ok: true };
  return { ok: false, retryAfter: Math.ceil(((1 - bucket.tokens) * REFILL_MS) / 1000) };
}

function dailyBudgetUsd(): number {
  const raw = (process.env.COACH_DAILY_BUDGET_USD ?? "").trim();
  const usd = Number(raw);
  // Unset or unparseable must not read as a $0 ceiling that blocks everything;
  // an explicit 0 still works as a kill switch.
  return raw !== "" && Number.isFinite(usd) && usd >= 0 ? usd : DEFAULT_DAILY_USD;
}

/** The ledger, rolled over if the UTC date has changed since the last call. */
function ledger() {
  const day = new Date().toISOString().slice(0, 10);
  if (state.day !== day) {
    state.day = day;
    state.spentUsd = 0;
  }
  return state;
}

export function spend(usd: number) {
  if (Number.isFinite(usd) && usd > 0) ledger().spentUsd += usd;
}

/** Dollars left today. Zero means stop generating until UTC midnight. */
export function budgetLeft(): number {
  return Math.max(0, dailyBudgetUsd() - ledger().spentUsd);
}

/**
 * What a response cost, in USD. An unknown model is charged at the coach rate:
 * over-counting the budget is cheap, under-counting is the whole risk.
 */
export function estimateCost(usage: TokenUsage, model: string = COACH_MODEL): number {
  const rates = MODEL_RATES[model] ?? MODEL_RATES[COACH_MODEL];
  const input = Math.max(0, Number(usage.input) || 0);
  const output = Math.max(0, Number(usage.output) || 0);
  // OpenAI reports cached tokens as part of `input`, not on top of it.
  const cached = Math.min(Math.max(0, Number(usage.cached) || 0), input);
  return ((input - cached) * rates.input + cached * rates.cached + output * rates.output) / 1_000_000;
}
