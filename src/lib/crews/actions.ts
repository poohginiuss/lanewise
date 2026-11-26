"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getAccountByRiotId, getSummoner } from "@/lib/riot/api";
import { isRiotError, type RiotApiError } from "@/lib/riot/errors";
import { getRegion, regionOfPlatform, type Region } from "@/lib/riot/regions";
import { parseRiotIdInput } from "@/lib/riot/riot-id";
import { gameFingerprint } from "./fingerprint";
import type { ReplayPlayer } from "./replay";
import { createCrew, isCrewId, loadCrew, updateCrew } from "./store";
import { MAX_GAMES, MAX_MEMBERS, type CrewGame, type CrewMember } from "./types";

/*
  Server Actions for crews. They're reachable by direct POST, so every input
  is validated here — including the stats the browser read from replays.
*/

export type ActionResult = { ok: true; message: string } | { ok: false; error: string };

const fail = (error: string): ActionResult => ({ ok: false, error });

// Every input comes from the browser: clamp strings and numbers.
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const count = (value: unknown, max = 10_000_000) => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0;
};
const riotIdKey = (name: string, tag: string) => `${name}#${tag}`.toLowerCase().replace(/\s+/g, "");

function riotMessage(error: RiotApiError): string {
  if (error.kind === "rate-limited") {
    return `Riot's rate limit is full — try again in about ${error.retryAfter ?? 30} seconds.`;
  }
  if (error.kind === "unauthorized") return "The Riot API key was rejected — renew it in .env.local.";
  return "Riot's API didn't answer. Try again in a moment.";
}

export async function createCrewAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
  const region = getRegion(String(form.get("region") ?? ""));
  if (!name) return fail("Give your crew a name.");
  if (!region) return fail("Pick the server your crew plays on.");
  const crew = await createCrew(name, region.slug);
  redirect(`/crews/${crew.id}`);
}

/** A Riot ID with a League profile on `region`, as a crew member. */
async function lookupMember(region: Region, gameName: string, tagLine: string, replayId?: string): Promise<CrewMember> {
  const account = await getAccountByRiotId(region, gameName, tagLine);
  const summoner = await getSummoner(region, account.puuid);
  return {
    puuid: account.puuid,
    gameName: account.gameName,
    tagLine: account.tagLine,
    icon: summoner.profileIconId,
    level: summoner.summonerLevel,
    ...(replayId ? { replayId } : {}),
    addedAt: Date.now(),
  };
}

export async function addMemberAction(crewId: string, riotId: string): Promise<ActionResult> {
  const crew = isCrewId(crewId) ? await loadCrew(crewId) : null;
  if (!crew) return fail("This crew doesn't exist.");
  const region = getRegion(crew.region);
  const id = region && parseRiotIdInput(String(riotId).slice(0, 50), region.defaultTag);
  if (!region || !id) return fail("Enter a Riot ID like Name#TAG.");
  if (crew.members.length >= MAX_MEMBERS) return fail(`A crew can have up to ${MAX_MEMBERS} members.`);

  let member: CrewMember;
  try {
    member = await lookupMember(region, id.gameName, id.tagLine);
  } catch (error) {
    if (isRiotError(error, "not-found")) {
      return fail(`No League player named ${id.gameName}#${id.tagLine} on ${region.label}.`);
    }
    if (isRiotError(error)) return fail(riotMessage(error));
    throw error;
  }

  const added = await updateCrew(crewId, (c) => {
    if (c.members.some((m) => m.puuid === member.puuid) || c.members.length >= MAX_MEMBERS) return false;
    c.members.push(member);
    return true;
  });
  refresh();
  return added
    ? { ok: true, message: `Added ${member.gameName}#${member.tagLine}.` }
    : fail(`${member.gameName}#${member.tagLine} is already in the crew.`);
}

export interface AddPlayersResult {
  /** Riot IDs that joined the crew. */
  added: string[];
  /** Why the others didn't, one line each. */
  problems: string[];
  /** Label of the server the crew moved to, when it did. */
  movedTo?: string;
}

/**
 * Adds players straight from a replay's scoreboard. A custom game only has
 * players from one server, so they're looked up on the replay's server
 * (from its file name), and a crew without members moves there.
 */
export async function addPlayersAction(crewId: string, platform: string, players: unknown): Promise<AddPlayersResult> {
  const stop = (problem: string): AddPlayersResult => ({ added: [], problems: [problem] });
  const crew = isCrewId(crewId) ? await loadCrew(crewId) : null;
  if (!crew) return stop("This crew doesn't exist.");
  const crewRegion = getRegion(crew.region);
  const region = regionOfPlatform(text(platform, 8)) ?? crewRegion;
  if (!region) return stop("Couldn't tell which server these games were played on.");
  if (crew.members.length && region.slug !== crew.region) {
    return stop(`These games were played on ${region.label}, but the crew is set to ${crewRegion?.label ?? crew.region}.`);
  }

  const wanted = new Map<string, { gameName: string; tagLine: string; replayId: string }>();
  for (const raw of Array.isArray(players) ? players.slice(0, 20) : []) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const gameName = text(r.gameName, 32);
    const tagLine = text(r.tagLine, 12);
    const key = riotIdKey(gameName, tagLine);
    if (!gameName || !tagLine || crew.members.some((m) => riotIdKey(m.gameName, m.tagLine) === key)) continue;
    wanted.set(key, { gameName, tagLine, replayId: text(r.replayId, 64) });
  }
  const room = MAX_MEMBERS - crew.members.length;
  const problems: string[] = [];
  if (wanted.size > room) problems.push(`Only ${room} more fit: a crew has up to ${MAX_MEMBERS} members.`);

  const found = await Promise.all(
    [...wanted.values()].slice(0, room).map(async (p) => {
      try {
        return await lookupMember(region, p.gameName, p.tagLine, p.replayId);
      } catch (error) {
        if (!isRiotError(error)) throw error;
        problems.push(
          `${p.gameName}#${p.tagLine}: ${isRiotError(error, "not-found") ? `no League account on ${region.label}.` : riotMessage(error)}`,
        );
        return null;
      }
    }),
  );

  const outcome = await updateCrew(crewId, (c) => {
    const wasEmpty = c.members.length === 0;
    const added: string[] = [];
    for (const member of found) {
      if (!member || c.members.length >= MAX_MEMBERS || c.members.some((m) => m.puuid === member.puuid)) continue;
      c.members.push(member);
      added.push(`${member.gameName}#${member.tagLine}`);
    }
    const move = wasEmpty && added.length > 0 && c.region !== region.slug;
    if (move) c.region = region.slug;
    return { added, movedTo: move ? region.label : undefined };
  });
  refresh();
  return { ...outcome, problems };
}

export async function setCrewRegionAction(crewId: string, slug: string): Promise<ActionResult> {
  const region = getRegion(text(slug, 8));
  const crew = isCrewId(crewId) ? await loadCrew(crewId) : null;
  if (!crew || !region) return fail("This crew or server doesn't exist.");
  await updateCrew(crewId, (c) => {
    c.region = region.slug;
  });
  refresh();
  return { ok: true, message: `The crew now plays on ${region.label}.` };
}

export async function removeMemberAction(crewId: string, puuid: string): Promise<ActionResult> {
  if (!isCrewId(crewId)) return fail("This crew doesn't exist.");
  await updateCrew(crewId, (c) => {
    c.members = c.members.filter((m) => m.puuid !== puuid);
    // Their games stay; they just count as a guest from now on.
    for (const game of c.games) {
      for (const p of game.players) if (p.member === puuid) p.member = null;
    }
  });
  refresh();
  return { ok: true, message: "Member removed." };
}

/* -------------------------------------------------------------------------- */
/* Games                                                                       */
/* -------------------------------------------------------------------------- */

function cleanPlayer(raw: unknown): ReplayPlayer | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const gameName = text(r.gameName, 32);
  if (!gameName) return null;
  return {
    gameName,
    tagLine: text(r.tagLine, 12),
    replayId: text(r.replayId, 64),
    champion: text(r.champion, 32).replace(/[^\w]/g, ""),
    team: r.team === 200 ? 200 : 100,
    win: r.win === true,
    position: text(r.position, 12),
    kills: count(r.kills, 100),
    deaths: count(r.deaths, 100),
    assists: count(r.assists, 150),
    gold: count(r.gold, 200_000),
    cs: count(r.cs, 3_000),
    damage: count(r.damage, 1_000_000),
    damageTaken: count(r.damageTaken, 2_000_000),
    vision: count(r.vision, 1_000),
    wardsPlaced: count(r.wardsPlaced, 1_000),
    ccSeconds: count(r.ccSeconds, 10_000),
    level: count(r.level, 30),
    items: Array.isArray(r.items) ? r.items.slice(0, 7).map((i) => count(i, 1_000_000)) : [],
  };
}

export interface AddGamesResult {
  ok: boolean;
  added: number;
  duplicates: number;
  rejected: string[];
}

export async function addGamesAction(crewId: string, uploads: unknown): Promise<AddGamesResult> {
  const empty = { ok: false, added: 0, duplicates: 0, rejected: [] as string[] };
  if (!isCrewId(crewId) || !Array.isArray(uploads)) return { ...empty, rejected: ["Invalid upload."] };

  const result = await updateCrew(crewId, (crew) => {
    const outcome = { ok: true, added: 0, duplicates: 0, rejected: [] as string[] };
    const existing = new Set(crew.games.map((g) => g.id));
    const needed = Math.min(4, Math.max(1, crew.members.length));
    const added: CrewGame[] = [];

    for (const [index, raw] of uploads.slice(0, 50).entries()) {
      const label = `Replay ${index + 1}`;
      const upload = raw as Record<string, unknown> | null;
      const players = Array.isArray(upload?.players)
        ? upload.players.slice(0, 10).map(cleanPlayer).filter((p): p is ReplayPlayer => p !== null)
        : [];
      const durationSeconds = count(upload?.durationSeconds, 4 * 3600);
      const playedAt = count(upload?.playedAt, Date.now() + 86_400_000);
      const riotGameId = count(upload?.riotGameId, Number.MAX_SAFE_INTEGER) || undefined;
      if (players.length < 2 || durationSeconds < 60 || !new Set(players.map((p) => p.team)).has(200)) {
        outcome.rejected.push(`${label}: doesn't look like a finished game.`);
        continue;
      }

      // Match players to members by replay id first, then by Riot ID.
      const matched: CrewGame["players"] = players.map((p) => {
        const member =
          crew.members.find((m) => m.replayId && m.replayId === p.replayId) ??
          crew.members.find((m) => riotIdKey(m.gameName, m.tagLine) === riotIdKey(p.gameName, p.tagLine));
        return { ...p, member: member?.puuid ?? null };
      });
      const members = matched.filter((p) => p.member).length;
      if (members < needed) {
        outcome.rejected.push(
          `${label}: only ${members} crew member${members === 1 ? "" : "s"} in this game (need ${needed}).`,
        );
        continue;
      }

      const id = gameFingerprint(durationSeconds, players);
      if (existing.has(id)) {
        outcome.duplicates++;
        continue;
      }
      if (crew.games.length >= MAX_GAMES) {
        outcome.rejected.push(`${label}: the crew already has ${MAX_GAMES} games.`);
        continue;
      }

      // Remember each member's replay id so renames don't break matching.
      for (const p of matched) {
        const member = crew.members.find((m) => m.puuid === p.member);
        if (member && !member.replayId && p.replayId) member.replayId = p.replayId;
      }
      const game = { id, riotGameId, playedAt: playedAt || Date.now(), durationSeconds, addedAt: Date.now(), players: matched };
      crew.games.push(game);
      added.push(game);
      existing.add(id);
      outcome.added++;
    }

    // Replays only know when they were downloaded, and match history lists
    // newest first, so a session's files often arrive in reverse. Game ids
    // only go up: hand the batch's timestamps out in game-id order.
    if (added.length > 1 && added.every((g) => g.riotGameId)) {
      const times = added.map((g) => g.playedAt).sort((a, b) => a - b);
      [...added].sort((a, b) => a.riotGameId! - b.riotGameId!).forEach((g, i) => (g.playedAt = times[i]));
    }
    return outcome;
  });

  refresh();
  return result;
}

export async function removeGameAction(crewId: string, gameId: string): Promise<ActionResult> {
  if (!isCrewId(crewId)) return fail("This crew doesn't exist.");
  await updateCrew(crewId, (c) => {
    c.games = c.games.filter((g) => g.id !== gameId);
  });
  refresh();
  return { ok: true, message: "Game removed." };
}
