import "server-only";
import { getStaticData, profileIconUrl } from "@/lib/ddragon";
import { getAccountByRiotId, getSummoner } from "@/lib/riot/api";
import { isRiotError } from "@/lib/riot/errors";
import type { Region } from "@/lib/riot/regions";
import { profilePath } from "@/lib/riot/riot-id";
import type { AccountDto } from "@/lib/riot/types";
import {
  forgetPlayer,
  indexAccount,
  normalizeName,
  searchIndex,
  type IndexedPlayer,
} from "./player-index";

/** What the search dropdown and the "which player?" page show. */
export interface PlayerSuggestion {
  gameName: string;
  tagLine: string;
  level: number | null;
  icon: string | null;
  path: string;
}

/** Probes wait briefly for a rate-limit slot; a search box must not stall. */
const PROBE_WAIT_MS = 1_500;

/**
 * Asks Riot directly for `name#tag` under the region's common default tags —
 * finds players nobody has looked up here yet. Each miss is cached.
 */
async function probeAccounts(region: Region, gameName: string, tags: string[]): Promise<AccountDto[]> {
  const results = await Promise.allSettled(
    tags.map((tag) => getAccountByRiotId(region, gameName, tag, { maxWaitMs: PROBE_WAIT_MS })),
  );
  const accounts = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));

  // Riot accounts span every Riot game: keep only those with a League
  // profile on this platform. The lookup also fills in icon and level.
  const checked = await Promise.all(
    accounts.map(async (account) => {
      try {
        const summoner = await getSummoner(region, account.puuid, { maxWaitMs: PROBE_WAIT_MS });
        await indexAccount(region, account, summoner);
        return account;
      } catch (error) {
        if (isRiotError(error, "not-found")) {
          await forgetPlayer(account.puuid);
          return null;
        }
        // Couldn't check (rate limit): keep it, without the extra details.
        await indexAccount(region, account);
        return account;
      }
    }),
  );
  return checked.filter((a): a is AccountDto => a !== null);
}

async function toSuggestions(region: Region, players: IndexedPlayer[]): Promise<PlayerSuggestion[]> {
  const dd = await getStaticData().catch(() => null);
  return players.map((p) => ({
    gameName: p.gameName,
    tagLine: p.tagLine,
    level: p.level,
    icon: dd && p.icon !== null ? profileIconUrl(dd.version, p.icon) : null,
    path: profilePath(region.slug, p),
  }));
}

function splitQuery(query: string) {
  const hash = query.lastIndexOf("#");
  return hash === -1
    ? { name: query.trim(), tag: "" }
    : { name: query.slice(0, hash).trim(), tag: query.slice(hash + 1).trim() };
}

/** Typeahead: index matches, plus a direct probe when the index can't settle it. */
export async function suggestPlayers(region: Region, query: string, limit = 8): Promise<PlayerSuggestion[]> {
  const { name, tag } = splitQuery(query);
  if (name.length < 2) return [];

  let players = await searchIndex(region, query, limit);
  const exact = players.filter((p) => normalizeName(p.gameName) === normalizeName(name));

  // A full tag names one account; a bare name tries the region's default
  // tags. Skip tags the index already knows for this exact name.
  const probeTags = tag.length >= 2 ? [tag] : name.length >= 3 ? region.commonTags : [];
  const known = new Set(exact.map((p) => p.tagLine.toLowerCase()));
  const missing = probeTags.filter((t) => !known.has(t.toLowerCase()));
  if (missing.length) {
    await probeAccounts(region, name, missing);
    players = await searchIndex(region, query, limit);
  }
  return toSuggestions(region, players);
}

/** Every known account with exactly this game name, after probing default tags. */
export async function findPlayersByName(region: Region, gameName: string): Promise<PlayerSuggestion[]> {
  await probeAccounts(region, gameName, region.commonTags);
  const target = normalizeName(gameName);
  const players = (await searchIndex(region, gameName, 50)).filter(
    (p) => normalizeName(p.gameName) === target,
  );
  return toSuggestions(region, players);
}
