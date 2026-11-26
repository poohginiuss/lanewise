import "server-only";
import { RiotApiError } from "./errors";

interface Window {
  limit: number;
  ms: number;
}

interface HostState {
  windows: Window[];
  /** Send times, oldest first. */
  sent: number[];
  blockedUntil: number;
}

/* Development-key defaults; replaced by whatever `X-App-Rate-Limit` reports. */
const DEFAULT_WINDOWS: Window[] = [
  { limit: 20, ms: 1_000 },
  { limit: 100, ms: 120_000 },
];

/**
 * Requests a typical page needs (a profile loads ~30 matches). A rate-limit
 * error reports when this many will fit again, so an automatic retry at that
 * moment loads the whole page instead of one more game.
 */
const PAGE_NEED = 30;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Parses `"100:120,20:1"` (requests:seconds pairs). */
function parseWindows(header: string | null): Window[] | null {
  if (!header) return null;
  const windows = header.split(",").map((pair) => {
    const [limit, seconds] = pair.split(":").map(Number);
    return { limit, ms: seconds * 1000 };
  });
  return windows.every((w) => w.limit > 0 && w.ms > 0) ? windows : null;
}

/*
  Only plain state lives on globalThis, so it survives dev hot reloads while
  the logic (and the error class it throws) always comes from current code.
*/
const store = globalThis as typeof globalThis & { __riotLimitState?: Map<string, HostState> };
const states = (store.__riotLimitState ??= new Map());

function stateOf(host: string): HostState {
  let state = states.get(host);
  if (!state) {
    state = { windows: DEFAULT_WINDOWS, sent: [], blockedUntil: 0 };
    states.set(host, state);
  }
  return state;
}

/** Milliseconds until `need` more requests fit in every window. */
function waitFor(state: HostState, now: number, need: number): number {
  let wait = Math.max(0, state.blockedUntil - now);
  for (const w of state.windows) {
    const inWindow = state.sent.filter((t) => t > now - w.ms);
    const allowed = w.limit - Math.min(need, w.limit);
    if (inWindow.length > allowed) {
      // Once this request ages out, only `allowed` remain in the window.
      const pivot = inWindow[inWindow.length - allowed - 1];
      wait = Math.max(wait, pivot + w.ms - now);
    }
  }
  return wait;
}

/**
 * Waits for a free slot on `host`. If that would take longer than
 * `maxWaitMs`, throws `rate-limited` straight away with a sensible
 * `retryAfter`, instead of leaving a page hanging for two minutes.
 */
export async function acquire(host: string, maxWaitMs: number): Promise<void> {
  const state = stateOf(host);
  const deadline = Date.now() + maxWaitMs;

  for (;;) {
    const now = Date.now();
    const longest = Math.max(...state.windows.map((w) => w.ms));
    state.sent = state.sent.filter((t) => t > now - longest);

    const wait = waitFor(state, now, 1);
    if (wait === 0) {
      state.sent.push(now);
      return;
    }
    if (now + wait > deadline) {
      const untilPageFits = Math.max(wait, waitFor(state, now, PAGE_NEED));
      throw new RiotApiError(
        "rate-limited",
        "Riot API rate limit reached",
        429,
        Math.ceil(untilPageFits / 1000) + 1,
      );
    }
    await sleep(wait + 25);
  }
}

/**
 * Adopts the limits and counts Riot reports, so requests made by another
 * process (or before a restart) are still accounted for.
 */
export function syncLimits(host: string, limitHeader: string | null, countHeader: string | null) {
  const state = stateOf(host);
  state.windows = parseWindows(limitHeader) ?? state.windows;
  const counts = parseWindows(countHeader);
  if (!counts) return;

  const now = Date.now();
  for (const { limit: count, ms } of counts) {
    const local = state.sent.filter((t) => t > now - ms).length;
    for (let i = local; i < count; i++) state.sent.push(now);
  }
  state.sent.sort((a, b) => a - b);
}

/** Honours a `Retry-After` from Riot. */
export function blockHost(host: string, seconds: number) {
  const state = stateOf(host);
  state.blockedUntil = Math.max(state.blockedUntil, Date.now() + seconds * 1000);
}
