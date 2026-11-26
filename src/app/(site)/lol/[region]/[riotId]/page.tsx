import { Suspense } from "react";
import { MatchRow } from "@/components/lol/match-row";
import { ChampionPoolCard, CoachTeaser, SummaryCard } from "@/components/lol/overview";
import { EmptyNote, RiotErrorNotice } from "@/components/lol/states";
import { OverviewSkeleton } from "@/components/lol/skeletons";
import { getStaticData } from "@/lib/ddragon";
import { MATCH_WINDOW, getProfile, getRecentMatches, type MatchBatch } from "@/lib/lol/data";
import { isRiotError } from "@/lib/riot/errors";
import { profilePath } from "@/lib/riot/riot-id";

export default async function OverviewPage({ params }: PageProps<"/lol/[region]/[riotId]">) {
  const { region, riotId } = await params;
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview regionSlug={region} riotIdSlug={riotId} />
    </Suspense>
  );
}

async function Overview({ regionSlug, riotIdSlug }: { regionSlug: string; riotIdSlug: string }) {
  const profile = await getProfile(regionSlug, riotIdSlug).catch(() => null);
  if (!profile) return null; // The layout renders the error or not-found state.

  let batch: MatchBatch;
  try {
    batch = await getRecentMatches(profile.region, profile.account.puuid, MATCH_WINDOW);
  } catch (error) {
    if (!isRiotError(error)) throw error;
    return <RiotErrorNotice error={error} context="the match history" />;
  }

  const { matches, fetchedAt, rateLimited, missing } = batch;
  if (!matches.length) {
    return rateLimited ? (
      <RiotErrorNotice error={rateLimited} context="the match history" />
    ) : (
      <EmptyNote title="No recent games">
        This player hasn&apos;t played any games we can load recently.
      </EmptyNote>
    );
  }

  const dd = await getStaticData();
  const { puuid } = profile.account;

  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
      <aside className="flex flex-col gap-6" aria-label="Summary">
        <SummaryCard matches={matches} puuid={puuid} />
        <CoachTeaser
          matches={matches}
          puuid={puuid}
          coachPath={`${profilePath(profile.region.slug, profile.account)}/coach`}
        />
        <ChampionPoolCard matches={matches} puuid={puuid} dd={dd} />
      </aside>

      <section aria-labelledby="history-title" className="flex min-w-0 flex-col gap-3">
        <h2 id="history-title" className="font-display text-lg font-bold text-foreground">
          Match history
        </h2>
        {rateLimited && (
          <RiotErrorNotice
            error={rateLimited}
            variant="banner"
            context={`${missing} more game${missing === 1 ? "" : "s"}`}
          />
        )}
        <ol className="flex flex-col gap-2">
          {matches.map((match) => (
            <MatchRow
              key={match.id}
              match={match}
              puuid={puuid}
              dd={dd}
              region={profile.region}
              now={fetchedAt}
            />
          ))}
        </ol>
      </section>
    </div>
  );
}
