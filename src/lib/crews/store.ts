import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import type { Crew } from "./types";

/*
  Crews live as one JSON file each under `.data/crews/`. Writes go through a
  per-crew queue and an atomic rename, so two members uploading at once can't
  overwrite each other. On a serverless host, swap this file for a database.
*/

const DIR = path.join(process.cwd(), ".data", "crews");
const ID = /^[a-z0-9]{10}$/;

export const isCrewId = (id: string) => ID.test(id);

const file = (id: string) => path.join(DIR, `${id}.json`);

const g = globalThis as typeof globalThis & { __crewLocks?: Map<string, Promise<unknown>> };
const locks = (g.__crewLocks ??= new Map());

export async function loadCrew(id: string): Promise<Crew | null> {
  if (!isCrewId(id)) return null;
  try {
    return JSON.parse(await readFile(file(id), "utf8")) as Crew;
  } catch {
    return null;
  }
}

/** For rendering: one read per request, shared by the crew layout and its tabs. */
export const getCrew = cache(loadCrew);

async function save(crew: Crew) {
  await mkdir(DIR, { recursive: true });
  const temp = `${file(crew.id)}.${randomBytes(4).toString("hex")}.tmp`;
  await writeFile(temp, JSON.stringify(crew));
  await rename(temp, file(crew.id));
}

/** Runs `change` on the latest copy of a crew and saves it, one change at a time. */
export async function updateCrew<T>(id: string, change: (crew: Crew) => T | Promise<T>): Promise<T> {
  const previous = locks.get(id) ?? Promise.resolve();
  const run = previous.then(async () => {
    const crew = await loadCrew(id);
    if (!crew) throw new Error("Crew not found");
    const result = await change(crew);
    await save(crew);
    return result;
  });
  // Keep the queue going even if this change fails.
  locks.set(id, run.catch(() => undefined));
  return run;
}

/** 10 random base-36 characters (~51 bits). The link is the access key, so no bias. */
function newId(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let id = "";
  while (id.length < 10) {
    for (const byte of randomBytes(16)) {
      // 252 = 36 × 7: dropping 252–255 keeps every character equally likely.
      if (byte < 252 && id.length < 10) id += alphabet[byte % 36];
    }
  }
  return id;
}

export async function createCrew(name: string, region: string): Promise<Crew> {
  const crew: Crew = { id: newId(), name, region, createdAt: Date.now(), members: [], games: [] };
  await save(crew);
  return crew;
}
