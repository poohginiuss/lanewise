import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

/*
  Generated plans on disk, under `.cache/coach/`.

  Not riot/cache.ts's diskSet, which is wired to `.cache/riot`, stores a bare
  blob and writes in place. A torn match file is one cheap re-fetch; a torn
  plan file is a permanent miss that re-bills OpenAI on every visit. So every
  entry carries what it was generated from — prompt version, patch, model —
  and every write lands whole, through a temp file and a rename.
*/

const DIR = path.join(process.cwd(), ".cache", "coach");

interface Envelope<T> {
  value: T;
  createdAt: number;
  promptVersion: number;
  ddVersion: string;
  model: string;
}

/* Only plain data on globalThis, so the write queue survives a hot reload. */
const store = globalThis as typeof globalThis & { __coachWrites?: Map<string, Promise<unknown>> };
const writes = (store.__coachWrites ??= new Map());

const file = (key: string) => path.join(DIR, `${key.replace(/[^\w.-]+/g, "_")}.json`);

/**
 * A plan still worth showing, or null. Advice written for another patch, an
 * older prompt or too long ago is a miss: it describes a game that has since
 * changed.
 */
export async function coachDiskGet<T>(
  key: string,
  opts: { promptVersion: number; ddVersion: string; maxAgeMs: number },
): Promise<T | null> {
  let envelope: Envelope<T> | null;
  try {
    envelope = JSON.parse(await readFile(file(key), "utf8")) as Envelope<T>;
  } catch {
    return null;
  }
  if (!envelope || typeof envelope !== "object" || envelope.value === undefined) return null;
  if (envelope.promptVersion !== opts.promptVersion || envelope.ddVersion !== opts.ddVersion) {
    return null;
  }
  // Phrased so a missing or unparseable `createdAt` fails towards a re-fetch.
  if (!(envelope.createdAt > Date.now() - opts.maxAgeMs)) return null;
  return envelope.value;
}

/** Stores a plan. Never throws: a cache that can't be written is still a served plan. */
export async function coachDiskSet<T>(
  key: string,
  value: T,
  meta: { promptVersion: number; ddVersion: string; model: string },
): Promise<void> {
  const envelope: Envelope<T> = { value, createdAt: Date.now(), ...meta };

  // One write at a time per key, so two requests that raced on a miss can't
  // interleave a mkdir, a temp file and a rename into a half-written entry.
  const previous = writes.get(key) ?? Promise.resolve();
  const queued = previous
    .then(async () => {
      await mkdir(DIR, { recursive: true });
      const target = file(key);
      const temp = `${target}.${randomBytes(4).toString("hex")}.tmp`;
      await writeFile(temp, JSON.stringify(envelope));
      await rename(temp, target);
    })
    // A read-only filesystem (some hosts) just means no disk cache — and a
    // rejection left in the queue would wedge every later write to this key.
    .catch(() => undefined);

  writes.set(key, queued);
  await queued;
  // Drop the key once nothing is behind it, so the queue can't grow forever.
  if (writes.get(key) === queued) writes.delete(key);
}
