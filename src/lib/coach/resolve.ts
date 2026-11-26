import "server-only";
import { cache } from "react";
import { getStaticData, type ChampionInfo } from "@/lib/ddragon";
import { getRecentMatches, type Profile } from "@/lib/lol/data";
import { findPlayer, type Match } from "@/lib/lol/model";
import { forgetPlayer, indexAccount } from "@/lib/lol/player-index";
import { RIFT_QUEUES } from "@/lib/lol/queues";
import { getAccountByRiotId, getLeagueEntries, getSummoner } from "@/lib/riot/api";
import { isRiotError } from "@/lib/riot/errors";
import type { Region } from "@/lib/riot/regions";
import { parseRiotIdInput, slugToRiotId, type RiotId } from "@/lib/riot/riot-id";
import type { AccountDto, LeagueEntryDto, SummonerDto } from "@/lib/riot/types";
import { resolveChampion } from "./champions";
import { championPool } from "./evidence";
import type { Role } from "./types";

/*
  One half of a matchup page, resolved from the query string: a champion, and
  optionally the player bringing it.

  Either input can name the champion. A typed name always wins, because it is
  the one thing the visitor is certain about — champ select is happening now,
  and their history is only a guess at what they are about to lock in. A Riot
  ID then still earns its request: it supplies the lane, the rank band and the
  games every number on the page is read from.

  Nothing here is allowed to hold the page. Riot is asked with a short ceiling
  and every failure becomes a `notice`, so a matchup page with an unreachable
  Riot ID renders as a champion-only one with a line explaining why.
*/

/**
 * Games read per side. Deliberately not the profile's 30: a matchup page pays
 * this twice, and the twelfth game back is already a different patch.
 */
export const MATCHUP_WINDOW = 12;

/** Champions offered back when a Riot ID names no champion of its own. */
const POOL_PICKS = 3;

/** Riot waits briefly for a rate-limit slot, then gives up — as the search box does. */
const PROBE_WAIT_MS = 1_500;

export type TierBand = "iron-bronze" | "silver-gold" | "plat-emerald" | "diamond-plus" | "any";

/** Which input decided the champion. */
export type ChampionSource = "champion" | "player" | "none";

/** Whether the lane was asked for or read off their games. */
export type RoleSource = "input" | "played" | "none";

export interface PoolPick {
  champion: ChampionInfo;
  games: number;
  wins: number;
}

/** The query params for one side, exactly as they arrive. */
export interface SideInput {
  champ?: string | null;
  riotId?: string | null;
  role?: string | null;
}

export interface ResolvedSide {
  /** The champion the page is built around. */
  champion: ChampionInfo | null;
  source: ChampionSource;
  /** The lane the evidence is read in. */
  role: Role | null;
  roleSource: RoleSource;
  /** The Riot ID that was looked up, in Riot's own spelling once it answered. */
  riotId: RiotId | null;
  puuid: string | null;
  /** Null when Riot answered for the account but not for the League profile. */
  profile: Profile | null;
  /** Their last `MATCHUP_WINDOW` games, newest first. Empty without a player. */
  matches: Match[];
  /** Their most-played champions in `role`, best first — the pick list, and where a `"player"` champion came from. */
  pool: PoolPick[];
  tierBand: TierBand;
  /** One line for the page when something degraded. */
  notice: string | null;
}

/* -------------------------------------------------------------------------- */
/* Reading the query string                                                    */
/* -------------------------------------------------------------------------- */

/** Riot's own names, plus what players and older links call the lanes. */
const ROLE_ALIASES: Record<string, Role> = {
  top: "TOP",
  toplane: "TOP",
  jungle: "JUNGLE",
  jungler: "JUNGLE",
  jg: "JUNGLE",
  jgl: "JUNGLE",
  middle: "MIDDLE",
  mid: "MIDDLE",
  midlane: "MIDDLE",
  bottom: "BOTTOM",
  bot: "BOTTOM",
  adc: "BOTTOM",
  adcarry: "BOTTOM",
  marksman: "BOTTOM",
  utility: "UTILITY",
  support: "UTILITY",
  supp: "UTILITY",
  sup: "UTILITY",
};

function parseRole(value: string): Role | null {
  return ROLE_ALIASES[value.toLowerCase().replace(/[^a-z]/g, "")] ?? null;
}

const riotIdLabel = (id: RiotId) => `${id.gameName}#${id.tagLine}`;

/**
 * The Riot ID as a form types it (`Name#TAG`) or as a profile link spells it
 * (`Name-TAG`). Only a trailing tag-shaped segment reads as a link, so a
 * player whose name contains a dash still resolves through the form path.
 */
function parseRiotIdParam(region: Region, input: string): RiotId | null {
  if (!input.includes("#") && /-[\p{L}\p{N}]{2,8}$/u.test(input)) {
    const fromLink = slugToRiotId(input);
    if (fromLink) return fromLink;
  }
  return parseRiotIdInput(input, region.defaultTag);
}

const TIER_BANDS: Record<string, TierBand> = {
  IRON: "iron-bronze",
  BRONZE: "iron-bronze",
  SILVER: "silver-gold",
  GOLD: "silver-gold",
  PLATINUM: "plat-emerald",
  EMERALD: "plat-emerald",
  DIAMOND: "diamond-plus",
  MASTER: "diamond-plus",
  GRANDMASTER: "diamond-plus",
  CHALLENGER: "diamond-plus",
};

/**
 * Solo queue only. Flex and Arena ranks say little about how a lane goes, and
 * an unranked player is coached for nobody in particular: "any".
 */
export function tierBandOf(leagues: LeagueEntryDto[]): TierBand {
  const solo = leagues.find((entry) => entry.queueType === "RANKED_SOLO_5x5");
  return solo ? (TIER_BANDS[solo.tier.toUpperCase()] ?? "any") : "any";
}

/** Their most-played lane in the window — the role the page falls back to. */
function playedRole(matches: Match[], puuid: string): Role | null {
  const counts = new Map<Role, number>();
  for (const match of matches) {
    if (match.remake || !RIFT_QUEUES.has(match.queueId)) continue;
    const position = findPlayer(match, puuid)?.position;
    if (position) counts.set(position, (counts.get(position) ?? 0) + 1);
  }
  // Insertion order is newest game first, so a tie goes to what they play now.
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/* -------------------------------------------------------------------------- */
/* The player behind a Riot ID                                                 */
/* -------------------------------------------------------------------------- */

interface PlayerSide {
  riotId: RiotId | null;
  puuid: string | null;
  profile: Profile | null;
  matches: Match[];
  leagues: LeagueEntryDto[];
  notice: string | null;
}

/** A fresh object every time: the empty arrays leave here as page state. */
const noPlayer = (notice: string | null = null, riotId: RiotId | null = null): PlayerSide => ({
  riotId,
  puuid: null,
  profile: null,
  matches: [],
  leagues: [],
  notice,
});

/** What to put on the page instead of this player's numbers. */
function noticeFor(error: unknown, label: string, region: Region): string {
  if (isRiotError(error, "not-found")) return `We couldn't find ${label} on ${region.label}.`;
  if (isRiotError(error, "rate-limited")) {
    return `Riot's rate limit is full, so ${label}'s games aren't in this plan yet.`;
  }
  return `Riot didn't answer for ${label}, so this plan is from the champions alone.`;
}

async function loadPlayer(region: Region, input: string): Promise<PlayerSide> {
  if (!input) return noPlayer();

  const asked = parseRiotIdParam(region, input);
  if (!asked) return noPlayer(`“${input}” isn't a Riot ID — it looks like Name#TAG.`);

  let account: AccountDto;
  try {
    account = await getAccountByRiotId(region, asked.gameName, asked.tagLine, {
      maxWaitMs: PROBE_WAIT_MS,
    });
  } catch (error) {
    if (!isRiotError(error)) throw error;
    return noPlayer(noticeFor(error, riotIdLabel(asked), region), asked);
  }

  const id: RiotId = { gameName: account.gameName, tagLine: account.tagLine };
  const label = riotIdLabel(id);

  // The rank is worth having but never worth failing over, so the two calls
  // are settled apart: a missing league entry only widens the tier band.
  const [summonerResult, leagueResult] = await Promise.allSettled([
    getSummoner(region, account.puuid, { maxWaitMs: PROBE_WAIT_MS }),
    getLeagueEntries(region, account.puuid),
  ]);

  let summoner: SummonerDto | null = null;
  let failure: unknown = null;
  if (summonerResult.status === "fulfilled") {
    summoner = summonerResult.value;
  } else {
    if (!isRiotError(summonerResult.reason)) throw summonerResult.reason;
    // A Riot account with no summoner here has never played League on this
    // shard; the search box should stop offering it.
    if (isRiotError(summonerResult.reason, "not-found")) {
      await forgetPlayer(account.puuid);
      return noPlayer(`${label} hasn't played League on ${region.label}.`, id);
    }
    failure = summonerResult.reason;
  }
  if (leagueResult.status === "rejected" && !isRiotError(leagueResult.reason)) {
    throw leagueResult.reason;
  }
  const leagues = leagueResult.status === "fulfilled" ? leagueResult.value : [];

  // Every account Riot confirms is worth indexing, summoner or not: the
  // search box learns the players people actually look up.
  await indexAccount(region, account, summoner ?? undefined);

  let matches: Match[] = [];
  let missing = 0;
  try {
    const batch = await getRecentMatches(region, account.puuid, MATCHUP_WINDOW);
    matches = batch.matches;
    missing = batch.missing;
  } catch (error) {
    if (!isRiotError(error)) throw error;
    failure = error;
  }

  // One line, chosen from what landed rather than from the first thing that
  // went wrong: a plan built on ten of twelve games is worth saying so about,
  // and one built on none has to say something else entirely.
  let notice: string | null = null;
  if (failure && !matches.length) {
    notice = noticeFor(failure, label, region);
  } else if (failure) {
    notice = `Riot didn't answer for ${label}'s profile, so this plan reads their games alone.`;
  } else if (missing) {
    notice = `Riot's rate limit left ${missing} of ${label}'s recent games out.`;
  } else if (!matches.length) {
    notice = `${label} has no recent games to read.`;
  }

  return {
    riotId: id,
    puuid: account.puuid,
    profile: summoner ? { region, account, summoner, leagues } : null,
    matches,
    leagues,
    notice,
  };
}

/* -------------------------------------------------------------------------- */
/* Resolving a side                                                            */
/* -------------------------------------------------------------------------- */

const resolve = cache(
  async (region: Region, champ: string, riotId: string, role: string): Promise<ResolvedSide> => {
    const asked = parseRole(role);
    const [dd, player] = await Promise.all([getStaticData(), loadPlayer(region, riotId)]);

    const played = player.puuid ? playedRole(player.matches, player.puuid) : null;
    const lane = asked ?? played;

    const pool = player.puuid
      ? championPool(player.matches, player.puuid, lane)
          .flatMap((stat) => {
            const champion = dd.champions.get(stat.championId);
            return champion ? [{ champion, games: stat.games, wins: stat.wins }] : [];
          })
          .slice(0, POOL_PICKS)
      : [];

    // A name that fits two champions resolves to neither, so the page says so
    // instead of quietly coaching a champion nobody typed.
    const named = champ ? resolveChampion(dd, champ) : null;
    const champion = named ?? pool[0]?.champion ?? null;

    let nameNotice: string | null = null;
    if (champ && !named) {
      nameNotice = champion
        ? `No champion matches “${champ}”, so this side is ${champion.name}.`
        : `No champion matches “${champ}”.`;
    }

    return {
      champion,
      source: champion ? (named ? "champion" : "player") : "none",
      role: lane,
      roleSource: asked ? "input" : played ? "played" : "none",
      riotId: player.riotId,
      puuid: player.puuid,
      profile: player.profile,
      matches: player.matches,
      pool,
      tierBand: tierBandOf(player.leagues),
      // A Riot problem outranks a typo: it is the one the visitor can't see.
      notice: player.notice ?? nameNotice,
    };
  },
);

/**
 * One side of the matchup, from the page's own query params.
 *
 * The work is memoised on plain strings rather than on this object: React's
 * cache compares arguments by identity, and a fresh `{ champ, riotId, role }`
 * per render would miss every time, paying for the same Riot lookups again in
 * `generateMetadata` and in each component that asks.
 */
export function resolveSide(region: Region, input: SideInput): Promise<ResolvedSide> {
  return resolve(
    region,
    (input.champ ?? "").trim(),
    (input.riotId ?? "").trim(),
    (input.role ?? "").trim(),
  );
}
