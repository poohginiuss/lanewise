import type { Metadata } from "next";
import { Suspense } from "react";
import { LaneTable, Levers, TrendPanel } from "@/components/lol/coach";
import { TabSkeleton } from "@/components/lol/skeletons";
import { Notices, RiotErrorNotice } from "@/components/lol/states";
import { analyzeDeaths } from "@/lib/analysis/deaths";
import { analyzeLane, analyzeTrend, trainingPlan } from "@/lib/analysis/lane";
import { loadProfileData } from "@/lib/lol/profile-data";

export const metadata: Metadata = { title: "Lane coach" };

export default async function CoachPage({ params }: PageProps<"/lol/[region]/[riotId]/coach">) {
  const { region, riotId } = await params;
  return (
    <Suspense fallback={<TabSkeleton />}>
      <Coach regionSlug={region} riotIdSlug={riotId} />
    </Suspense>
  );
}

async function Coach({ regionSlug, riotIdSlug }: { regionSlug: string; riotIdSlug: string }) {
  const data = await loadProfileData(regionSlug, riotIdSlug, { timelines: true });
  if (data.kind === "none") return null;
  if (data.kind === "error") return <RiotErrorNotice error={data.error} context="the coach report" />;

  const { matches } = data.batch;
  const { puuid } = data.profile.account;
  const lane = analyzeLane(matches, puuid, data.timelines);
  const deaths = analyzeDeaths(matches, data.timelines, puuid);

  return (
    <div className="flex flex-col gap-8">
      <Notices notices={data.notices} context="Some match timelines" />
      <Levers lane={lane} plan={trainingPlan(lane)} earlyDeathZone={deaths.earlyZones[0]?.zone} />
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <LaneTable lane={lane} />
        <TrendPanel trend={analyzeTrend(lane)} />
      </div>
    </div>
  );
}
