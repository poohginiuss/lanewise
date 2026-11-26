import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RememberCrew, ShareLink } from "@/components/crews/crew-controls";
import { SectionTabs, type SectionTab } from "@/components/lol/section-tabs";
import { getCrew } from "@/lib/crews/store";
import { DEFAULT_REGION, getRegion } from "@/lib/riot/regions";

const TABS: SectionTab[] = [
  { segment: null, label: "Custom games" },
  { segment: "ranked", label: "Solo/Duo" },
];

export async function generateMetadata({ params }: LayoutProps<"/crews/[crewId]">): Promise<Metadata> {
  const crew = await getCrew((await params).crewId);
  // Invite links are private: keep crew pages out of search engines.
  return { title: crew ? `${crew.name} · Crew` : "Crew", robots: { index: false } };
}

export default async function CrewLayout({ params, children }: LayoutProps<"/crews/[crewId]">) {
  const crew = await getCrew((await params).crewId);
  if (!crew) notFound();
  const region = getRegion(crew.region) ?? DEFAULT_REGION;

  return (
    <div className="mx-auto flex max-w-7xl flex-col px-4 pt-10 pb-10 sm:px-6">
      <RememberCrew crew={{ id: crew.id, name: crew.name, region: region.short }} />

      <header className="flex flex-wrap items-end gap-4 pb-6">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-xs font-semibold tracking-wide text-primary-light-foreground uppercase">
            Crew · {region.label}
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight break-words text-foreground sm:text-4xl">
            {crew.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {crew.members.length} member{crew.members.length === 1 ? "" : "s"} · {crew.games.length} game
            {crew.games.length === 1 ? "" : "s"} · anyone with the invite link can view, add members and
            upload games
          </p>
        </div>
        <div className="sm:ml-auto">
          <ShareLink path={`/crews/${crew.id}`} />
        </div>
      </header>

      <SectionTabs label="Crew sections" basePath={`/crews/${crew.id}`} tabs={TABS} />
      <div className="pt-6">{children}</div>
    </div>
  );
}
