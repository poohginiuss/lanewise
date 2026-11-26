import "server-only";
import { cache } from "react";
import {
  getAccountByRiotId,
  getLeagueEntries,
  getMatch,
  getMatchIds,
  getSummoner,
  getTimeline,
} from "@/lib/riot/api";
import { memoryGet, memorySet } from "@/lib/riot/cache";
import { isRiotError, type RiotApiError } from "@/lib/riot/errors";
import { getRegion, type Region } from "@/lib/riot/regions";
import { slugToRiotId } from "@/lib/riot/riot-id";
import type { AccountDto, LeagueEntryDto, SummonerDto } from "@/lib/riot/types";
import { toMatch, toTimeline, type Match, type Timeline } from "./model";
import { forgetPlayer, indexAccount, indexMatch } from "./player-index";

/** Recent games loaded for the profile and every analysis. */
export const MATCH_WINDOW = 30;

const HOUR = 60 * 60 * 1000;

export interface Profile {
  region: Region;
  account: AccountDto;
  summoner: SummonerDto;
  leagues: LeagueEntryDto[];
}

/**
 * Resolves `/lol/[region]/[riotId]` to a player, or `null` when the region,
 * the Riot ID or the account doesn't exist. Other Riot failures throw.
 */
export const getProfile = cache(
  async (regionSlug: string, riotIdSlug: string): Promise<Profile | null> => {
    const region = getRegion(regionSlug);
    const id = slugToRiotId(riotIdSlug);
    if (!region || !id) return null;

    let account: AccountDto;
    try {
      account = await getAccountByRiotId(region, id.gameName, id.tagLine);
    } catch (error) {
      if (isRiotError(error, "not-found")) return null;
      throw error;
    }

    let summoner: SummonerDto;
    let leagues: LeagueEntryDto[];
    try {
      [summoner, leagues] = await Promise.all([
        getSummoner(region, account.puuid),
        getLeagueEntries(region, account.puuid),
      ]);
    } catch (error) {
      // The Riot account exists but has never played League on this server.
      if (isRiotError(error, "not-found")) {
        await forgetPlayer(account.puuid);
        return null;
      }
      throw error;
    }
    await indexAccount(region, account, summoner);
    return { region, account, summoner, leagues };
  },
);

/** Bump when `Match` changes shape, so models cached in memory are rebuilt. */
const MODEL_VERSION = 2;

async function loadMatch(region: Region, id: string): Promise<Match> {
  const key = `match:v${MODEL_VERSION}:${id}`;
  const cached = memoryGet<Match>(key);
  if (cached) return cached;
  const dto = await getMatch(region, id);
  await indexMatch(dto);
  const match = toMatch(dto);
  memorySet(key, match, 6 * HOUR);
  return match;
}

export async function loadTimeline(region: Region, id: string): Promise<Timeline> {
  const key = `timeline:${id}`;
  const cached = memoryGet<Timeline>(key);
  if (cached) return cached;
  const timeline = toTimeline(await getTimeline(region, id));
  memorySet(key, timeline, HOUR);
  return timeline;
}

export interface MatchBatch {
  matches: Match[];
  /** When the batch was assembled; the reference point for "3 hours ago". */
  fetchedAt: number;
  /** Games that couldn't be fetched because of the rate limit. */
  missing: number;
  /** Set when the batch stopped early because of the rate limit. */
  rateLimited?: RiotApiError;
}

/**
 * Runs per-match requests, keeping whatever succeeds. Rate-limited requests
 * are counted as missing. A 403/404 on a single match is skipped, since some
 * modes (Swiftplay, ARAM: Mayhem) aren't served by match-v5; only when every
 * request fails that way is it treated as a real fault (e.g. an expired key).
 */
async function settle<T>(tasks: Promise<T>[]) {
  const results = await Promise.allSettled(tasks);
  const values = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  const failures: unknown[] = results.flatMap((r) => (r.status === "rejected" ? [r.reason] : []));

  const limited: unknown[] = failures.filter((e) => isRiotError(e, "rate-limited"));
  const unavailable: unknown[] = failures.filter(
    (e) => isRiotError(e, "not-found") || isRiotError(e, "unauthorized"),
  );
  const fatal = failures.find((e) => !limited.includes(e) && !unavailable.includes(e));
  if (fatal) throw fatal;
  if (!values.length && !limited.length && unavailable.length) throw unavailable[0];

  // Report the longest wait, so an automatic retry comes back when all fit.
  const rateLimited = (limited as RiotApiError[]).reduce<RiotApiError | undefined>(
    (worst, e) => (!worst || (e.retryAfter ?? 0) > (worst.retryAfter ?? 0) ? e : worst),
    undefined,
  );
  return { values, missing: limited.length, rateLimited };
}

/** The player's latest games, newest first. */
export const getRecentMatches = cache(
  async (region: Region, puuid: string, count: number = MATCH_WINDOW): Promise<MatchBatch> => {
    const ids = await getMatchIds(region, puuid, { count });
    const { values, missing, rateLimited } = await settle(
      ids.map((id) => loadMatch(region, id)),
    );
    return {
      matches: values.sort((a, b) => b.startedAt - a.startedAt),
      fetchedAt: Date.now(),
      missing,
      rateLimited,
    };
  },
);

export async function getTimelines(region: Region, matchIds: string[]) {
  const { values, missing, rateLimited } = await settle(
    matchIds.map((id) => loadTimeline(region, id)),
  );
  return { timelines: values, missing, rateLimited };
}
