import "server-only";
import { diskGet, diskSet, memoryGet, memoryGetStale, memorySet } from "./cache";
import { RiotApiError, errorFromStatus, isRiotError } from "./errors";
import { acquire, blockHost, syncLimits } from "./rate-limit";

const TIMEOUT_MS = 10_000;
/**
 * How long a request may queue for a rate-limit slot before giving up. Past
 * this, a countdown screen serves people better than a skeleton that sits.
 */
const MAX_WAIT_MS = 8_000;

export interface RequestOptions {
  /** Keep the parsed response in memory this long (ms). */
  ttl?: number;
  /** Persist to disk forever — for finished matches and timelines. */
  immutable?: boolean;
  /** Remember a 404 this long (ms) so repeat misses cost nothing. */
  notFoundTtl?: number;
  maxWaitMs?: number;
}

// Registered symbol: the memory cache outlives module reloads in dev.
const NOT_FOUND = Symbol.for("lanewise.riot.not-found");

const store = globalThis as typeof globalThis & {
  __riotInflight?: Map<string, Promise<unknown>>;
};
const inflight = (store.__riotInflight ??= new Map());

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * GET `https://{host}{path}` with the server's API key. Handles caching,
 * de-duplicates identical in-flight requests and respects rate limits. When
 * the limit is full or Riot is down, a recent cached answer is served instead
 * of an error.
 */
export async function riotGet<T>(
  host: string,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const key = `${host}${path}`;

  const cached = memoryGet<T | symbol>(key);
  // Any symbol is a remembered 404 (API responses are never symbols).
  if (typeof cached === "symbol") throw errorFromStatus(404);
  if (cached !== undefined) return cached;

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const request = (async () => {
    if (options.immutable) {
      const stored = await diskGet<T>(key);
      if (stored !== undefined) return stored;
    }
    try {
      const value = await send<T>(host, path, options.maxWaitMs ?? MAX_WAIT_MS);
      if (options.immutable) await diskSet(key, value);
      if (options.ttl) memorySet(key, value, options.ttl);
      return value;
    } catch (error) {
      if (options.notFoundTtl && isRiotError(error, "not-found")) {
        memorySet(key, NOT_FOUND, options.notFoundTtl, 0);
      }
      if (isRiotError(error, "rate-limited") || isRiotError(error, "unavailable")) {
        const stale = memoryGetStale<T | symbol>(key);
        if (stale !== undefined && typeof stale !== "symbol") return stale;
      }
      throw error;
    }
  })();

  inflight.set(key, request);
  try {
    return await request;
  } finally {
    inflight.delete(key);
  }
}

async function send<T>(host: string, path: string, maxWaitMs: number): Promise<T> {
  const apiKey = process.env.RIOT_API_KEY;
  if (!apiKey) {
    throw new RiotApiError("unauthorized", "RIOT_API_KEY is not set in .env.local");
  }

  // One retry covers a transient 5xx, a network blip, or a short 429 back-off.
  for (let attempt = 0; ; attempt++) {
    await acquire(host, maxWaitMs);

    let response: Response;
    try {
      response = await fetch(`https://${host}${path}`, {
        headers: { "X-Riot-Token": apiKey },
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      if (attempt === 0) continue;
      throw new RiotApiError("unavailable", "Couldn't reach the Riot API");
    }

    syncLimits(
      host,
      response.headers.get("x-app-rate-limit"),
      response.headers.get("x-app-rate-limit-count"),
    );
    if (response.ok) return (await response.json()) as T;

    const retryAfter = Number(response.headers.get("retry-after")) || undefined;
    if (response.status === 429) {
      const wait = retryAfter ?? 2;
      blockHost(host, wait);
      if (attempt === 0 && wait * 1000 <= maxWaitMs) continue;
    } else if (response.status >= 500 && attempt === 0) {
      await sleep(400);
      continue;
    }
    throw errorFromStatus(response.status, retryAfter);
  }
}
