/*
  Layer 2 of a matchup page: what the two players' own games actually say.

  Pure — matches in, plain numbers out — so the page, the prompt and the
  personal notes all read the same figures without anyone spending a second
  Riot request on them. Every figure is scoped to one role, and to one
  champion where there is one: a record that mixes three lanes answers a
  question nobody asked.

  Nothing here rounds or hides. Each number carries the games it came from,
  because twelve games is a small window and a bare "67% win rate" off two
  games reads as fact on a page full of them.
*/

import { championStats, type ChampionStat } from "@/lib/analysis/champions";
import { laneGames } from "@/lib/analysis/lane";
import { analyzeMatchups } from "@/lib/analysis/matchups";
import { findPlayer, type Match, type Player } from "@/lib/lol/model";
import { RIFT_QUEUES } from "@/lib/lol/queues";
import type { MatchupEvidence, PlayedBuild, Role, SideEvidence } from "./types";

/** One game is an anecdote: callers hide a head-to-head record under this. */
export const MIN_VERSUS_GAMES = 2;

/** Under this many games a win rate stays null — 1 of 2 reads as "50%" and isn't. */
export const MIN_RATE_GAMES = 3;

/** Inventory slots, so a remembered build can never list more than one. */
const ITEM_SLOTS = 6;

/** One player in this matchup, as much of them as the page could resolve. */
export interface EvidenceSide {
  puuid: string;
  /** The champion every figure below is about; null leaves only `pool` filled. */
  championKey: number | null;
  /** Their recent games, newest first — a `MatchBatch.matches` straight through. */
  matches: Match[];
}

export interface EvidenceInput {
  /** The lane both sides are read in. Null widens it to every Rift game. */
  role: Role | null;
  me: EvidenceSide | null;
  them: EvidenceSide | null;
  /**
   * Ids that count as a finished item, e.g. `new Set(catalog.legendary)`.
   * Data Dragon knows which ids are components and this module can't, so
   * without it a remembered build lists whatever was in the inventory.
   */
  finished?: ReadonlySet<number>;
}

interface Appearance {
  match: Match;
  player: Player;
}

/**
 * Coachable games — matchmade Summoner's Rift, no remakes — where they played
 * `role`, and `championKey` when one is given.
 */
function appearances(
  matches: Match[],
  puuid: string,
  role: Role | null,
  championKey: number | null,
): Appearance[] {
  return matches.flatMap((match) => {
    if (match.remake || !RIFT_QUEUES.has(match.queueId)) return [];
    const player = findPlayer(match, puuid);
    if (!player) return [];
    if (role && player.position !== role) return [];
    if (championKey !== null && player.championId !== championKey) return [];
    return [{ match, player }];
  });
}

/**
 * Their champions in `role`, most played first. Shared with the resolver,
 * which offers the top of it as the pick list when a Riot ID names no champion.
 */
export function championPool(matches: Match[], puuid: string, role: Role | null): ChampionStat[] {
  return championStats(
    appearances(matches, puuid, role, null).map((a) => a.match),
    puuid,
  );
}

/** The value seen most often; a tie goes to the newest game, since rows are newest first. */
function commonest<T>(values: T[]): T | null {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);

  let best: T | null = null;
  let bestCount = 0;
  // Map iteration is insertion order, and `>` keeps the first of a tie.
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

/**
 * The build they really ran on this champion: their usual spells and keystone,
 * and the items they finish with most often. Frequency beats recency here —
 * the point is what they habitually buy, not what one game happened to end on.
 */
function playedBuild(rows: Appearance[], finished?: ReadonlySet<number>): PlayedBuild | null {
  if (!rows.length) return null;

  // Summoner spells are stored in key order (D then F), which is a setting,
  // not a choice: sorting makes Flash/Ignite and Ignite/Flash the same pair.
  const pair = commonest(rows.map((r) => [...r.player.spells].sort((a, b) => a - b).join(":")));

  const seen = new Map<number, { games: number; slots: number }>();
  for (const row of rows) {
    const counted = new Set<number>();
    for (const [slot, id] of row.player.items.entries()) {
      if (id <= 0 || counted.has(id)) continue;
      if (finished && !finished.has(id)) continue;
      counted.add(id);
      const entry = seen.get(id) ?? { games: 0, slots: 0 };
      entry.games += 1;
      entry.slots += slot;
      seen.set(id, entry);
    }
  }

  return {
    games: rows.length,
    wins: rows.filter((r) => r.player.win).length,
    spells: pair ? pair.split(":").map(Number) : [],
    keystone: commonest(rows.flatMap((r) => (r.player.keystone === null ? [] : [r.player.keystone]))),
    items: [...seen.entries()]
      // Inventory slots fill in purchase order, so the average slot ranks a
      // tie the way the items were bought.
      .sort((a, b) => b[1].games - a[1].games || a[1].slots / a[1].games - b[1].slots / b[1].games)
      .slice(0, ITEM_SLOTS)
      .map(([id]) => id),
  };
}

function sideEvidence(
  side: EvidenceSide,
  role: Role | null,
  finished?: ReadonlySet<number>,
): SideEvidence {
  const pool = championPool(side.matches, side.puuid, role);
  const stat = pool.find((s) => s.championId === side.championKey);
  const rows =
    side.championKey === null ? [] : appearances(side.matches, side.puuid, role, side.championKey);

  return {
    games: stat?.games ?? 0,
    wins: stat?.wins ?? 0,
    // Zeros, not nulls, for the rates: the type has no room for "unknown" and
    // `games` already tells the caller how much any of it is worth.
    winRate: stat && stat.games >= MIN_RATE_GAMES ? stat.winRate : null,
    kda: stat?.kda ?? 0,
    deaths: stat?.deaths ?? 0,
    csPerMinute: stat?.csPerMinute ?? 0,
    build: playedBuild(rows, finished),
    pool: pool.map((s) => ({ key: s.championId, games: s.games, wins: s.wins })),
  };
}

/**
 * My record on my champion into theirs. Narrowed to the one opponent first,
 * so the matchup analysis returns exactly the row this page is about.
 */
function versusRecord(
  me: EvidenceSide,
  theirChampionKey: number,
  role: Role | null,
): MatchupEvidence["versus"] {
  if (me.championKey === null) return null;

  const games = laneGames(me.matches, me.puuid).filter(
    (g) =>
      g.championId === me.championKey &&
      g.opponentChampionId === theirChampionKey &&
      (!role || g.position === role),
  );
  const [row] = analyzeMatchups(games);
  // No row at all rather than a 0-of-0: the page shows the lane, not a blank.
  return row ? { games: row.games, wins: row.wins, csDiffAt10: row.csAt10 } : null;
}

/**
 * Everything the two players' own games contribute to one matchup page. A
 * side that never resolved is null, so the caller can tell "no games" from
 * "nobody asked".
 */
export function buildEvidence({ role, me, them, finished }: EvidenceInput): MatchupEvidence {
  return {
    versus:
      me && them && them.championKey !== null ? versusRecord(me, them.championKey, role) : null,
    me: me ? sideEvidence(me, role, finished) : null,
    them: them ? sideEvidence(them, role, finished) : null,
  };
}
