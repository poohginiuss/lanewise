import "server-only";
import { recentLaneMatchIds } from "@/lib/analysis/lane";
import { isRiotError, type RiotApiError } from "@/lib/riot/errors";
import {
  MATCH_WINDOW,
  getProfile,
  getRecentMatches,
  getTimelines,
  type MatchBatch,
  type Profile,
} from "./data";
import type { Timeline } from "./model";

/** Timelines cost one request each; the newest lane games tell the most. */
export const TIMELINE_GAMES = 10;

export type ProfileData =
  /** Missing or failing profiles are handled by the profile layout. */
  | { kind: "none" }
  | { kind: "error"; error: RiotApiError }
  | {
      kind: "ok";
      profile: Profile;
      batch: MatchBatch;
      timelines: Map<string, Timeline>;
      /** Partial failures (usually the rate limit) to show above the content. */
      notices: RiotApiError[];
    };

/** Everything a profile tab needs, with Riot failures returned instead of thrown. */
export async function loadProfileData(
  regionSlug: string,
  riotIdSlug: string,
  { timelines = false }: { timelines?: boolean } = {},
): Promise<ProfileData> {
  const profile = await getProfile(regionSlug, riotIdSlug).catch(() => null);
  if (!profile) return { kind: "none" };

  try {
    const batch = await getRecentMatches(profile.region, profile.account.puuid, MATCH_WINDOW);
    const notices = batch.rateLimited ? [batch.rateLimited] : [];
    const byId = new Map<string, Timeline>();

    if (timelines) {
      try {
        const ids = recentLaneMatchIds(batch.matches, profile.account.puuid, TIMELINE_GAMES);
        const result = await getTimelines(profile.region, ids);
        for (const timeline of result.timelines) byId.set(timeline.matchId, timeline);
        if (result.rateLimited) notices.push(result.rateLimited);
      } catch (error) {
        if (!isRiotError(error)) throw error;
        notices.push(error);
      }
    }
    return { kind: "ok", profile, batch, timelines: byId, notices };
  } catch (error) {
    if (isRiotError(error)) return { kind: "error", error };
    throw error;
  }
}
