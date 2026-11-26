import type { Metadata } from "next";
import { Suspense } from "react";
import { HabitSummary, JungleGames, RouteMap, SidePrediction } from "@/components/lol/jungle";
import { SectionSkeleton } from "@/components/lol/skeletons";
import { EmptyNote, RiotErrorNotice } from "@/components/lol/states";
import { analyzePathing, jungleMatches, type PathingHabits } from "@/lib/analysis/pathing";
import { getStaticData } from "@/lib/ddragon";
import { MATCH_WINDOW, getProfile, getRecentMatches, getTimelines, type Profile } from "@/lib/lol/data";
import { isRiotError, type RiotApiError } from "@/lib/riot/errors";

export const metadata: Metadata = { title: "Jungle habits" };

const TIMELINE_GAMES = 10;
const MIN_GAMES = 3;

export default async function JunglePage({ params }: PageProps<"/lol/[region]/[riotId]/jungle">) {
  const { region, riotId } = await params;
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6" aria-busy="true" aria-label="Reading jungle timelines">
          <SectionSkeleton height="h-28" />
          <SectionSkeleton height="h-[28rem]" />
        </div>
      }
    >
      <Jungle regionSlug={region} riotIdSlug={riotId} />
    </Suspense>
  );
}

type JungleData =
  | { kind: "error"; error: RiotApiError }
  | { kind: "too-few"; jungleGames: number; total: number }
  | { kind: "ok"; habits: PathingHabits; rateLimited?: RiotApiError };

async function loadJungle(profile: Profile): Promise<JungleData> {
  const { puuid } = profile.account;
  try {
    const { matches } = await getRecentMatches(profile.region, puuid, MATCH_WINDOW);
    const jungle = jungleMatches(matches, puuid).slice(0, TIMELINE_GAMES);
    if (jungle.length < MIN_GAMES) {
      return { kind: "too-few", jungleGames: jungle.length, total: matches.length };
    }
    const { timelines, rateLimited } = await getTimelines(
      profile.region,
      jungle.map((m) => m.id),
    );
    const habits = analyzePathing(jungle, new Map(timelines.map((t) => [t.matchId, t])), puuid);
    return { kind: "ok", habits, rateLimited };
  } catch (error) {
    if (isRiotError(error)) return { kind: "error", error };
    throw error;
  }
}

async function Jungle({ regionSlug, riotIdSlug }: { regionSlug: string; riotIdSlug: string }) {
  const profile = await getProfile(regionSlug, riotIdSlug).catch(() => null);
  if (!profile) return null;

  const data = await loadJungle(profile);
  if (data.kind === "error") return <RiotErrorNotice error={data.error} context="their jungle games" />;
  if (data.kind === "too-few") {
    return (
      <EmptyNote title={`Not enough jungle games (${data.jungleGames} of the last ${data.total})`}>
        Jungle habits need at least {MIN_GAMES} recent Summoner&apos;s Rift games played in the jungle.
        Look up a jungler — your own, or one you&apos;re about to play against — to see where they
        start and gank first.
      </EmptyNote>
    );
  }

  const { habits, rateLimited } = data;
  const dd = await getStaticData();

  return (
    <div className="flex flex-col gap-6">
      {rateLimited && (
        <RiotErrorNotice error={rateLimited} variant="banner" context="Some jungle timelines" />
      )}
      <div>
        <h2 className="font-display text-xl font-bold text-foreground">
          How {profile.account.gameName} opens the game
        </h2>
        <p className="text-sm text-muted-foreground">
          From timelines of their last {habits.games.length} jungle games. Starts are read relative
          to their own buffs, so habits carry over between blue and red side.
        </p>
      </div>

      <HabitSummary habits={habits} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SidePrediction habits={habits} teamId={100} />
        <SidePrediction habits={habits} teamId={200} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[26rem_1fr]">
        <RouteMap habits={habits} dd={dd} />
        <JungleGames habits={habits} dd={dd} />
      </div>
    </div>
  );
}
