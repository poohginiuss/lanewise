import type { Metadata } from "next";
import { Suspense } from "react";
import { LeadsPanel } from "@/components/lol/leads";
import { TabSkeleton } from "@/components/lol/skeletons";
import { Notices, RiotErrorNotice } from "@/components/lol/states";
import { analyzeLeads } from "@/lib/analysis/leads";
import { getStaticData } from "@/lib/ddragon";
import { loadProfileData } from "@/lib/lol/profile-data";

export const metadata: Metadata = { title: "Throws & comebacks" };

export default async function LeadsPage({ params }: PageProps<"/lol/[region]/[riotId]/leads">) {
  const { region, riotId } = await params;
  return (
    <Suspense fallback={<TabSkeleton />}>
      <Leads regionSlug={region} riotIdSlug={riotId} />
    </Suspense>
  );
}

async function Leads({ regionSlug, riotIdSlug }: { regionSlug: string; riotIdSlug: string }) {
  const data = await loadProfileData(regionSlug, riotIdSlug, { timelines: true });
  if (data.kind === "none") return null;
  if (data.kind === "error") return <RiotErrorNotice error={data.error} context="your gold swings" />;

  const report = analyzeLeads(data.batch.matches, data.timelines, data.profile.account.puuid);
  const dd = await getStaticData();

  return (
    <div className="flex flex-col gap-6">
      <Notices notices={data.notices} context="Some match timelines" />
      <LeadsPanel report={report} dd={dd} />
    </div>
  );
}
