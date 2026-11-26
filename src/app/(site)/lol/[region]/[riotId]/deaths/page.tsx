import type { Metadata } from "next";
import { Suspense } from "react";
import { DeathAttribution, DeathMap } from "@/components/lol/deaths";
import { TabSkeleton } from "@/components/lol/skeletons";
import { Notices, RiotErrorNotice } from "@/components/lol/states";
import { analyzeDeaths } from "@/lib/analysis/deaths";
import { getStaticData } from "@/lib/ddragon";
import { loadProfileData } from "@/lib/lol/profile-data";

export const metadata: Metadata = { title: "Death map" };

export default async function DeathsPage({ params }: PageProps<"/lol/[region]/[riotId]/deaths">) {
  const { region, riotId } = await params;
  return (
    <Suspense fallback={<TabSkeleton />}>
      <Deaths regionSlug={region} riotIdSlug={riotId} />
    </Suspense>
  );
}

async function Deaths({ regionSlug, riotIdSlug }: { regionSlug: string; riotIdSlug: string }) {
  const data = await loadProfileData(regionSlug, riotIdSlug, { timelines: true });
  if (data.kind === "none") return null;
  if (data.kind === "error") return <RiotErrorNotice error={data.error} context="the death map" />;

  const deaths = analyzeDeaths(data.batch.matches, data.timelines, data.profile.account.puuid);
  const dd = await getStaticData();

  return (
    <div className="flex flex-col gap-6">
      <Notices notices={data.notices} context="Some match timelines" />
      <div className="grid gap-6 lg:grid-cols-[28rem_1fr]">
        <DeathMap deaths={deaths} dd={dd} />
        <DeathAttribution deaths={deaths} dd={dd} />
      </div>
    </div>
  );
}
