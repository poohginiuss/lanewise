import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LadderSummary, LadderTable } from "@/components/crews/ranked-views";
import { EmptyNote, Notices, Panel, RiotErrorNotice } from "@/components/lol/states";
import { loadCrewLadder } from "@/lib/crews/ranked";
import { getCrew } from "@/lib/crews/store";
import { getStaticData, profileIconUrl } from "@/lib/ddragon";
import { DEFAULT_REGION, getRegion } from "@/lib/riot/regions";

export async function generateMetadata({ params }: PageProps<"/crews/[crewId]/ranked">): Promise<Metadata> {
  const crew = await getCrew((await params).crewId);
  return { title: crew ? `${crew.name} · Solo/Duo` : "Crew" };
}

/** The Solo/Duo tab: official ranks of the crew's members, and nobody else. */
export default async function CrewRankedPage({ params }: PageProps<"/crews/[crewId]/ranked">) {
  const crew = await getCrew((await params).crewId);
  if (!crew) notFound();
  const region = getRegion(crew.region) ?? DEFAULT_REGION;

  if (!crew.members.length) {
    return (
      <EmptyNote title="No members yet">
        Add your crew on the{" "}
        <Link href={`/crews/${crew.id}`} className="font-medium text-primary-light-foreground hover:underline">
          Custom games
        </Link>{" "}
        tab, and their Solo/Duo ranks show up here.
      </EmptyNote>
    );
  }

  const ladder = await loadCrewLadder(region, crew.members);
  if (ladder.errors[0] && ladder.rows.every((r) => r.failed)) {
    return <RiotErrorNotice error={ladder.errors[0]} context="your crew's ranks" />;
  }

  const dd = await getStaticData();
  const icons = new Map(
    crew.members.flatMap((m) => (m.icon !== null ? [[m.puuid, profileIconUrl(dd.version, m.icon)] as const] : [])),
  );
  const ranked = ladder.rows.filter((r) => r.solo).length;

  return (
    <div className="flex flex-col gap-6">
      <Notices notices={ladder.errors} context="The missing ranks" />
      <LadderSummary rows={ladder.rows} icons={icons} />
      <Panel
        id="ladder"
        title="Solo/Duo ladder"
        description={`${ranked} of ${crew.members.length} members ranked this season on ${region.label}. Straight from Riot, refreshed every couple of minutes.`}
      >
        <LadderTable rows={ladder.rows} regionSlug={region.slug} icons={icons} />
      </Panel>
    </div>
  );
}
