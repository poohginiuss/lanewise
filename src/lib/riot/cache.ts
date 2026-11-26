import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/*
  Two tiers. Memory holds short-lived answers (ranks, match lists, live games)
  for a few minutes. Disk holds finished matches and timelines, which never
  change, so a restart doesn't spend rate limit fetching them again.
*/

interface Entry {
  value: unknown;
  /** Fresh until here. */
  expires: number;
  /** Kept until here as a fallback for when Riot can't be reached. */
  staleUntil: number;
}

const MAX_ENTRIES = 3000;
const STALE_MS = 6 * 60 * 60 * 1000;
const CACHE_DIR = path.join(process.cwd(), ".cache", "riot");

const store = globalThis as typeof globalThis & {
  __riotMemory?: Map<string, Entry>;
};
const memory = (store.__riotMemory ??= new Map());

function entry(key: string): Entry | undefined {
  const found = memory.get(key);
  if (!found) return undefined;
  if ((found.staleUntil ?? found.expires) < Date.now()) {
    memory.delete(key);
    return undefined;
  }
  // Re-insert so Map order doubles as least-recently-used order.
  memory.delete(key);
  memory.set(key, found);
  return found;
}

/** A fresh cached value, or undefined. */
export function memoryGet<T>(key: string): T | undefined {
  const found = entry(key);
  return found && found.expires >= Date.now() ? (found.value as T) : undefined;
}

/** The last cached value even if expired — for when the rate limit is full. */
export function memoryGetStale<T>(key: string): T | undefined {
  return entry(key)?.value as T | undefined;
}

export function memorySet(key: string, value: unknown, ttlMs: number, staleMs = STALE_MS) {
  const now = Date.now();
  memory.set(key, { value, expires: now + ttlMs, staleUntil: now + ttlMs + staleMs });
  if (memory.size > MAX_ENTRIES) {
    memory.delete(memory.keys().next().value!);
  }
}

function diskPath(key: string): string {
  return path.join(CACHE_DIR, `${key.replace(/[^\w.-]+/g, "_")}.json`);
}

export async function diskGet<T>(key: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(diskPath(key), "utf8")) as T;
  } catch {
    return undefined;
  }
}

export async function diskSet(key: string, value: unknown) {
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(diskPath(key), JSON.stringify(value));
  } catch {
    // A read-only filesystem (some hosts) just means no disk cache.
  }
}
