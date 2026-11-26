import "server-only";
import { getLeagueEntries } from "@/lib/riot/api";
import { isRiotError, type RiotApiError } from "@/lib/riot/errors";
import type { Region } from "@/lib/riot/regions";
import type { LeagueEntryDto } from "@/lib/riot/types";
import type { CrewMember } from "./types";

/*
  The crew's official ranks: one league-v4 call per member (cached for two
  minutes). This is Riot's own ranking, so it's shown as-is: no ratings are
  derived from it beyond an average of the ranks themselves.
*/

const TIERS = ["IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM", "EMERALD", "DIAMOND", "MASTER", "GRANDMASTER", "CHALLENGER"];
const DIVISIONS = ["IV", "III", "II", "I"];
const APEX = TIERS.indexOf("MASTER");

export interface LadderRow {
  member: CrewMember;
  solo: LeagueEntryDto | null;
  flex: LeagueEntryDto | null;
  /** Riot didn't answer for this member (rate limit, outage). */
  failed: boolean;
}

export interface CrewLadder {
  /** Solo/Duo ranked members first, highest first; then unranked; then failed. */
  rows: LadderRow[];
  errors: RiotApiError[];
}

/** Rank on one line: Iron IV 0 LP = 0, 100 per division; Master+ adds LP to 2800. */
export function rankPoints(entry: LeagueEntryDto): number {
  const tier = TIERS.indexOf(entry.tier);
  if (tier >= APEX) return APEX * 400 + entry.leaguePoints;
  return tier * 400 + DIVISIONS.indexOf(entry.rank) * 100 + entry.leaguePoints;
}

/** The rank at `points` on the same line, e.g. for a crew average. */
export function rankAt(points: number): { tier: string; rank: string; leaguePoints: number } {
  if (points >= APEX * 400) return { tier: "MASTER", rank: "I", leaguePoints: Math.round(points - APEX * 400) };
  const p = Math.max(0, points);
  return {
    tier: TIERS[Math.floor(p / 400)],
    rank: DIVISIONS[Math.floor((p % 400) / 100)],
    leaguePoints: Math.round(p % 100),
  };
}

/** Tier first, so a Grandmaster always sits above a Master with more LP. */
function compareEntries(a: LeagueEntryDto, b: LeagueEntryDto): number {
  return TIERS.indexOf(b.tier) - TIERS.indexOf(a.tier) || rankPoints(b) - rankPoints(a);
}

function compareRows(a: LadderRow, b: LadderRow): number {
  const group = (r: LadderRow) => (r.failed ? 2 : r.solo ? 0 : 1);
  return (
    group(a) - group(b) ||
    (a.solo && b.solo ? compareEntries(a.solo, b.solo) : 0) ||
    (a.flex && b.flex ? compareEntries(a.flex, b.flex) : Number(Boolean(b.flex)) - Number(Boolean(a.flex))) ||
    a.member.gameName.localeCompare(b.member.gameName)
  );
}

export async function loadCrewLadder(region: Region, members: CrewMember[]): Promise<CrewLadder> {
  const errors: RiotApiError[] = [];
  const rows = await Promise.all(
    members.map(async (member): Promise<LadderRow> => {
      try {
        const entries = await getLeagueEntries(region, member.puuid);
        return {
          member,
          solo: entries.find((e) => e.queueType === "RANKED_SOLO_5x5") ?? null,
          flex: entries.find((e) => e.queueType === "RANKED_FLEX_SR") ?? null,
          failed: false,
        };
      } catch (error) {
        if (!isRiotError(error)) throw error;
        // No League profile on this server reads as unranked, not as a failure.
        if (isRiotError(error, "not-found")) return { member, solo: null, flex: null, failed: false };
        errors.push(error);
        return { member, solo: null, flex: null, failed: true };
      }
    }),
  );
  // The longest wait first, so a notice counts down long enough.
  errors.sort((a, b) => (b.retryAfter ?? 0) - (a.retryAfter ?? 0));
  return { rows: rows.sort(compareRows), errors };
}
