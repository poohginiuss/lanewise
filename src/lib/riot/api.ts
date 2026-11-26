import "server-only";
import { riotGet } from "./client";
import { accountRoute, type Region } from "./regions";
import type {
  AccountDto,
  LeagueEntryDto,
  LeagueListDto,
  MatchDto,
  SummonerDto,
  TimelineDto,
} from "./types";

const MINUTE = 60_000;

const platformHost = (region: Region) => `${region.platform}.api.riotgames.com`;
const regionalHost = (region: Region) => `${region.regional}.api.riotgames.com`;
const accountHost = (region: Region) => `${accountRoute(region)}.api.riotgames.com`;
const seg = encodeURIComponent;

export function getAccountByRiotId(
  region: Region,
  gameName: string,
  tagLine: string,
  { maxWaitMs }: { maxWaitMs?: number } = {},
) {
  return riotGet<AccountDto>(
    accountHost(region),
    `/riot/account/v1/accounts/by-riot-id/${seg(gameName)}/${seg(tagLine)}`,
    // Misses are remembered for 10 minutes: name search probes guesses.
    { ttl: 30 * MINUTE, notFoundTtl: 10 * MINUTE, maxWaitMs },
  );
}

export function getAccountByPuuid(region: Region, puuid: string) {
  return riotGet<AccountDto>(
    accountHost(region),
    `/riot/account/v1/accounts/by-puuid/${seg(puuid)}`,
    { ttl: 30 * MINUTE },
  );
}

export function getSummoner(
  region: Region,
  puuid: string,
  { maxWaitMs }: { maxWaitMs?: number } = {},
) {
  return riotGet<SummonerDto>(
    platformHost(region),
    `/lol/summoner/v4/summoners/by-puuid/${seg(puuid)}`,
    // A 404 means "no League profile on this server" — worth remembering.
    { ttl: 5 * MINUTE, notFoundTtl: 10 * MINUTE, maxWaitMs },
  );
}

export function getLeagueEntries(region: Region, puuid: string) {
  return riotGet<LeagueEntryDto[]>(
    platformHost(region),
    `/lol/league/v4/entries/by-puuid/${seg(puuid)}`,
    { ttl: 2 * MINUTE },
  );
}

export function getChallengerLadder(region: Region) {
  return riotGet<LeagueListDto>(
    platformHost(region),
    "/lol/league/v4/challengerleagues/by-queue/RANKED_SOLO_5x5",
    { ttl: 30 * MINUTE },
  );
}

export function getMatchIds(
  region: Region,
  puuid: string,
  { count = 20, start = 0, queue }: { count?: number; start?: number; queue?: number } = {},
) {
  const query = new URLSearchParams({ start: String(start), count: String(count) });
  if (queue !== undefined) query.set("queue", String(queue));
  return riotGet<string[]>(
    regionalHost(region),
    `/lol/match/v5/matches/by-puuid/${seg(puuid)}/ids?${query}`,
    { ttl: MINUTE },
  );
}

export function getMatch(region: Region, matchId: string) {
  return riotGet<MatchDto>(regionalHost(region), `/lol/match/v5/matches/${seg(matchId)}`, {
    immutable: true,
  });
}

export function getTimeline(region: Region, matchId: string) {
  return riotGet<TimelineDto>(
    regionalHost(region),
    `/lol/match/v5/matches/${seg(matchId)}/timeline`,
    { immutable: true },
  );
}
