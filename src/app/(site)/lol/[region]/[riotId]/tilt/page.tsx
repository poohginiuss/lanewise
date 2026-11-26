import type { Metadata } from "next";
import { Suspense } from "react";
import { TabSkeleton } from "@/components/lol/skeletons";
import { Notices, RiotErrorNotice } from "@/components/lol/states";
import { GameLengthPanel, TiltGuard } from "@/components/lol/tilt";
import { TimeOfDay } from "@/components/lol/time-of-day";
import { analyzeSessions } from "@/lib/analysis/sessions";
import { analyzeGameLength } from "@/lib/analysis/timing";
import { loadProfileData } from "@/lib/lol/profile-data";

export const metadata: Metadata = { title: "Tilt & timing" };

export default async function TiltPage({ params }: PageProps<"/lol/[region]/[riotId]/tilt">) {
  const { region, riotId } = await params;
  return (
    <Suspense fallback={<TabSkeleton />}>
      <Tilt regionSlug={region} riotIdSlug={riotId} />
    </Suspense>
  );
}

async function Tilt({ regionSlug, riotIdSlug }: { regionSlug: string; riotIdSlug: string }) {
  const data = await loadProfileData(regionSlug, riotIdSlug);
  if (data.kind === "none") return null;
  if (data.kind === "error") return <RiotErrorNotice error={data.error} context="your session history" />;

  const { matches } = data.batch;
  const { puuid } = data.profile.account;
  const tilt = analyzeSessions(matches, puuid);

  return (
    <div className="flex flex-col gap-6">
      <Notices notices={data.notices} context="Some games" />
      <div className="grid gap-6 lg:grid-cols-2">
        <TiltGuard tilt={tilt} />
        <div className="flex flex-col gap-6">
          <GameLengthPanel length={analyzeGameLength(matches, puuid)} overall={tilt.winRate} />
          <TimeOfDay games={tilt.timeline.map((g) => ({ startedAt: g.startedAt, win: g.win }))} />
        </div>
      </div>
    </div>
  );
}
