import type { Metadata } from "next";
import { Suspense } from "react";
import { AutofillPanel, DuosPanel, MatchupsPanel } from "@/components/lol/matchups";
import { ChampionPoolCard } from "@/components/lol/overview";
import { TabSkeleton } from "@/components/lol/skeletons";
import { Notices, RiotErrorNotice } from "@/components/lol/states";
import { analyzeAutofill } from "@/lib/analysis/champions";
import { analyzeLane } from "@/lib/analysis/lane";
import { analyzeDuos, analyzeMatchups } from "@/lib/analysis/matchups";
import { getStaticData } from "@/lib/ddragon";
import { loadProfileData } from "@/lib/lol/profile-data";

export const metadata: Metadata = { title: "Matchups & duos" };

export default async function MatchupsPage({ params }: PageProps<"/lol/[region]/[riotId]/matchups">) {
  const { region, riotId } = await params;
  return (
    <Suspense fallback={<TabSkeleton />}>
      <Matchups regionSlug={region} riotIdSlug={riotId} />
    </Suspense>
  );
}

async function Matchups({ regionSlug, riotIdSlug }: { regionSlug: string; riotIdSlug: string }) {
  const data = await loadProfileData(regionSlug, riotIdSlug);
  if (data.kind === "none") return null;
  if (data.kind === "error") return <RiotErrorNotice error={data.error} context="your matchups" />;

  const { matches } = data.batch;
  const { puuid } = data.profile.account;
  const dd = await getStaticData();
  const lane = analyzeLane(matches, puuid);

  return (
    <div className="flex flex-col gap-6">
      <Notices notices={data.notices} context="Some games" />
      <div className="grid gap-6 lg:grid-cols-2">
        <MatchupsPanel
          rows={analyzeMatchups(lane.games)}
          dd={dd}
          plan={{
            region: data.profile.region.slug,
            riotId: `${data.profile.account.gameName}#${data.profile.account.tagLine}`,
            role: lane.mainPosition,
          }}
        />
        <div className="flex min-w-0 flex-col gap-6">
          <DuosPanel duos={analyzeDuos(matches, puuid)} region={data.profile.region} />
          <AutofillPanel autofill={analyzeAutofill(matches, puuid)} />
        </div>
      </div>
      <ChampionPoolCard matches={matches} puuid={puuid} dd={dd} limit={12} />
    </div>
  );
}
