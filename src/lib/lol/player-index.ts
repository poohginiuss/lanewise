import "server-only";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { regionOfMatch, type Region } from "@/lib/riot/regions";
import type { AccountDto, MatchDto, SummonerDto } from "@/lib/riot/types";

/*
  Riot's API can only resolve an exact `Name#TAG`, so name search runs on our
  own index of players seen in loaded matches and profile lookups — the same
  approach large stat sites use. One entry per PUUID; a newer sighting
  replaces the old Riot ID, so renamed players never show their old names.
*/

export interface IndexedPlayer {
  puuid: string;
  gameName: string;
  tagLine: string;
  region: string;
  icon: number | null;
  level: number | null;
  /** When this Riot ID was last confirmed; the newest sighting wins. */
  seenAt: number;
}

const CACHE = path.join(process.cwd(), ".cache");
const INDEX_FILE = path.join(CACHE, "players.json");
const MATCH_FILE = /_lol_match_v5_matches_[A-Za-z0-9]+_\d+\.json$/;

interface Store {
  players: Map<string, IndexedPlayer>;
  ready: Promise<void> | null;
  saveTimer: ReturnType<typeof setTimeout> | null;
}

const g = globalThis as typeof globalThis & { __playerIndex?: Store };
const store = (g.__playerIndex ??= { players: new Map(), ready: null, saveTimer: null });

function upsert(player: IndexedPlayer): boolean {
  const existing = store.players.get(player.puuid);
  if (existing && existing.seenAt > player.seenAt) return false;
  store.players.set(player.puuid, {
    ...player,
    // Keep known details if the newer sighting lacks them.
    icon: player.icon ?? existing?.icon ?? null,
    level: player.level ?? existing?.level ?? null,
  });
  return true;
}

function scheduleSave() {
  if (store.saveTimer) return;
  store.saveTimer = setTimeout(async () => {
    store.saveTimer = null;
    try {
      await mkdir(CACHE, { recursive: true });
      await writeFile(INDEX_FILE, JSON.stringify([...store.players.values()]));
    } catch {
      // Read-only filesystem: the index just lives in memory.
    }
  }, 5_000);
}

function addMatch(dto: MatchDto): boolean {
  const region = regionOfMatch(dto.metadata.matchId);
  if (!region) return false;
  let changed = false;
  for (const p of dto.info.participants) {
    if (!p.puuid || !p.riotIdGameName || !p.riotIdTagline) continue;
    changed =
      upsert({
        puuid: p.puuid,
        gameName: p.riotIdGameName,
        tagLine: p.riotIdTagline,
        region: region.slug,
        icon: p.profileIcon ?? null,
        level: p.summonerLevel ?? null,
        seenAt: dto.info.gameEndTimestamp ?? dto.info.gameCreation,
      }) || changed;
  }
  return changed;
}

async function load() {
  try {
    const saved = JSON.parse(await readFile(INDEX_FILE, "utf8")) as IndexedPlayer[];
    for (const player of saved) upsert(player);
    return;
  } catch {
    // No saved index yet: build one from matches already cached on disk.
  }
  try {
    const files = (await readdir(path.join(CACHE, "riot"))).filter((f) => MATCH_FILE.test(f));
    for (const file of files) {
      try {
        addMatch(JSON.parse(await readFile(path.join(CACHE, "riot", file), "utf8")));
      } catch {
        // Skip unreadable files.
      }
    }
    if (store.players.size) scheduleSave();
  } catch {
    // No cache directory yet.
  }
}

function ready(): Promise<void> {
  store.ready ??= load();
  return store.ready;
}

/** Records everyone in a loaded match. */
export async function indexMatch(dto: MatchDto) {
  await ready();
  if (addMatch(dto)) scheduleSave();
}

/** Records an account confirmed by account-v1 (authoritative, current). */
export async function indexAccount(region: Region, account: AccountDto, summoner?: SummonerDto) {
  await ready();
  const changed = upsert({
    puuid: account.puuid,
    gameName: account.gameName,
    tagLine: account.tagLine,
    region: region.slug,
    icon: summoner?.profileIconId ?? null,
    level: summoner?.summonerLevel ?? null,
    seenAt: Date.now(),
  });
  if (changed) scheduleSave();
}

/** Drops a player, e.g. a Riot account with no League profile on this server. */
export async function forgetPlayer(puuid: string) {
  await ready();
  if (store.players.delete(puuid)) scheduleSave();
}

/** Case- and space-insensitive form used for matching. */
export const normalizeName = (name: string) => name.toLowerCase().replace(/\s+/g, "");

/**
 * Known players in `region` whose name matches `query` (`name` or
 * `name#tagprefix`): exact names first, then prefixes, then substrings.
 */
export async function searchIndex(region: Region, query: string, limit = 8): Promise<IndexedPlayer[]> {
  await ready();
  const hash = query.lastIndexOf("#");
  const name = normalizeName(hash === -1 ? query : query.slice(0, hash));
  const tag = hash === -1 ? "" : query.slice(hash + 1).trim().toLowerCase();
  if (!name) return [];

  const hits: { player: IndexedPlayer; rank: number }[] = [];
  for (const player of store.players.values()) {
    if (player.region !== region.slug) continue;
    if (tag && !player.tagLine.toLowerCase().startsWith(tag)) continue;
    const candidate = normalizeName(player.gameName);
    const rank = candidate === name ? 0 : candidate.startsWith(name) ? 1 : candidate.includes(name) ? 2 : -1;
    if (rank >= 0) hits.push({ player, rank });
  }
  return hits
    .sort((a, b) => a.rank - b.rank || b.player.seenAt - a.player.seenAt)
    .slice(0, limit)
    .map((h) => h.player);
}
