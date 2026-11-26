import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { Info } from "lucide-react";
import { ChampionIcon } from "@/components/lol/icons";
import { BriefSkeleton, PlanSkeleton } from "@/components/lol/skeletons";
import { CoachErrorNotice, EmptyNote } from "@/components/lol/states";
import { EnemyKit, MatchupBrief, ThreatCard } from "@/components/matchup/brief";
import { BuildPanel, LanePlanPanel, LockIn, TipsPanel } from "@/components/matchup/build-card";
import { EvidencePanel, NotesPanel, PickStrip } from "@/components/matchup/evidence";
import { MatchupForm } from "@/components/matchup/matchup-form";
import { getCoachCatalog } from "@/lib/coach/catalog";
import { championOptions } from "@/lib/coach/champions";
import { CoachError } from "@/lib/coach/errors";
import { buildEvidence } from "@/lib/coach/evidence";
import { loadMatchupPlan, loadPersonalNotes, type NotesResult, type PlanResult } from "@/lib/coach/plan";
import { patchLabel } from "@/lib/coach/prompt";
import { resolveSide, type ResolvedSide } from "@/lib/coach/resolve";
import { ROLE_LABELS, type ChampionDetail, type Role } from "@/lib/coach/types";
import { expandSkillOrder } from "@/lib/coach/validate";
import { getStaticData, type ChampionInfo, type StaticData } from "@/lib/ddragon";
import { getChampionDetail } from "@/lib/ddragon-detail";
import { DEFAULT_REGION, getRegion } from "@/lib/riot/regions";

/*
  The matchup coach. Three layers render independently:
    1. Riot facts  — their kit, cooldowns, Riot's own tips. Always present.
    2. Your games  — records and builds from match-v5, with sample sizes.
    3. The plan    — generated, every id validated, streamed in under Suspense.
  Layers 1 and 2 never wait on layer 3, so the page is useful in champ select
  whether or not a plan (or an OpenAI key) exists.
*/

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

/** Last resort when neither side's games say which lane this is. */
function roleFromTags(champion: ChampionInfo | null): Role {
  const tags = champion?.tags ?? [];
  if (tags.includes("Marksman")) return "BOTTOM";
  if (tags.includes("Support")) return "UTILITY";
  if (tags.includes("Mage") || tags.includes("Assassin")) return "MIDDLE";
  return "TOP";
}

interface Params {
  region: string;
  champ: string;
  me: string;
  vschamp: string;
  vs: string;
  role: string;
  pick: string;
}

function readParams(params: Record<string, string | string[] | undefined>): Params {
  return {
    region: first(params.region).trim(),
    champ: first(params.champ).trim(),
    me: first(params.me).trim(),
    vschamp: first(params.vschamp).trim(),
    vs: first(params.vs).trim(),
    role: first(params.role).trim(),
    pick: first(params.pick).trim(),
  };
}

export async function generateMetadata({ searchParams }: PageProps<"/matchup">): Promise<Metadata> {
  const params = readParams(await searchParams);
  const dd = await getStaticData();
  const named = (value: string) =>
    [...dd.champions.values()].find((c) => c.name.toLowerCase() === value.toLowerCase())?.name;
  const mine = named(params.champ);
  const theirs = named(params.vschamp);
  // A named player's habits shouldn't reach a search engine; champion-only URLs are the shareable ones.
  const robots = params.me || params.vs ? { index: false } : undefined;
  return {
    title: mine && theirs ? `${mine} vs ${theirs}` : "Matchup coach",
    description:
      mine && theirs
        ? `How to beat ${theirs} as ${mine}: runes, items, skill order and what to play around.`
        : "Runes, items, skill order and lane tips for any League of Legends matchup.",
    robots,
  };
}

export default async function MatchupPage({ searchParams }: PageProps<"/matchup">) {
  const params = readParams(await searchParams);
  const region = getRegion(params.region) ?? DEFAULT_REGION;
  const dd = await getStaticData();
  const patch = patchLabel(dd.version);

  const [mine, theirs] = await Promise.all([
    resolveSide(region, { champ: params.champ, riotId: params.me, role: params.role }),
    resolveSide(region, { champ: params.vschamp, riotId: params.vs, role: params.role }),
  ]);

  // ?pick= locks the plan to one champion out of an enemy player's likely picks.
  const picked = params.pick ? (dd.champions.get(Number(params.pick)) ?? null) : null;
  const enemyChampion = picked ?? theirs.champion;

  // With nothing resolved there is no lane to guess at: leave it to the form,
  // which shows its own default rather than an arbitrary one.
  const known = mine.role ?? theirs.role ?? (mine.champion ? roleFromTags(mine.champion) : null);
  const role: Role = known ?? "MIDDLE";
  const values = {
    region: region.slug,
    champ: mine.champion?.name ?? params.champ,
    me: mine.riotId ? `${mine.riotId.gameName}#${mine.riotId.tagLine}` : params.me,
    vschamp: enemyChampion?.name ?? params.vschamp,
    vs: theirs.riotId ? `${theirs.riotId.gameName}#${theirs.riotId.tagLine}` : params.vs,
    role: known ?? "",
  };
  const champions = championOptions(dd);
  const notices = [mine.notice, theirs.notice].filter((n): n is string => Boolean(n));
  const ready = Boolean(mine.champion && enemyChampion);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold tracking-wide text-primary-light-foreground uppercase">
          Matchup coach · Patch {patch}
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight break-words text-foreground sm:text-4xl">
          {ready ? (
            <span className="flex flex-wrap items-center gap-3">
              <ChampionIcon dd={dd} id={mine.champion!.key} size={40} />
              {mine.champion!.name}
              <span className="text-muted-foreground">vs</span>
              <ChampionIcon dd={dd} id={enemyChampion!.key} size={40} />
              {enemyChampion!.name}
              <span className="text-lg font-bold text-muted-foreground">{ROLE_LABELS[role]}</span>
            </span>
          ) : (
            "Win your lane"
          )}
        </h1>
        {!ready && (
          <p className="max-w-3xl text-base text-muted-foreground sm:text-lg">
            Give your champion and theirs — or just Riot IDs, and we&apos;ll work out who plays what. You get
            spells, runes, items, skill order and what to play around, for this exact lane.
          </p>
        )}
      </header>

      <MatchupForm champions={champions} values={values} collapsed={ready} />

      {notices.map((notice) => (
        <p key={notice} className="flex items-center gap-2 rounded-md bg-warning-light px-3 py-2 text-sm text-foreground ring-1 ring-inset ring-warning-ring">
          <Info className="size-4 shrink-0 text-warning-light-foreground" aria-hidden />
          {notice}
        </p>
      ))}

      {!ready ? (
        <MissingSides dd={dd} mine={mine} theirs={theirs} params={params} region={region.slug} role={role} />
      ) : (
        <MatchupBody
          dd={dd}
          region={region.slug}
          role={role}
          patch={patch}
          mine={mine}
          theirs={theirs}
          myChampion={mine.champion!}
          enemyChampion={enemyChampion!}
        />
      )}
    </div>
  );
}

/** Nothing to plan yet: say which half is missing, and offer their likely picks. */
function MissingSides({
  dd,
  mine,
  theirs,
  params,
  region,
  role,
}: {
  dd: StaticData;
  mine: ResolvedSide;
  theirs: ResolvedSide;
  params: Params;
  region: string;
  role: Role;
}) {
  const href = (key: number) =>
    `/matchup?region=${region}&champ=${encodeURIComponent(params.champ || (mine.champion?.name ?? ""))}` +
    `&me=${encodeURIComponent(params.me)}&vs=${encodeURIComponent(params.vs)}&pick=${key}&role=${role}`;

  return (
    <div className="flex flex-col gap-4">
      {theirs.pool.length > 0 && (
        <PickStrip dd={dd} picks={theirs.pool} title="Who they're likely to pick" hrefFor={href} />
      )}
      <EmptyNote title={mine.champion ? "Who are you up against?" : "Start with your champion"}>
        {mine.champion
          ? "Name their champion, or give their Riot ID and pick from what they actually play."
          : "Type a champion — or paste your Riot ID and we'll use the one you play most in this lane."}
      </EmptyNote>
    </div>
  );
}

async function MatchupBody({
  dd,
  region,
  role,
  patch,
  mine,
  theirs,
  myChampion,
  enemyChampion,
}: {
  dd: StaticData;
  region: string;
  role: Role;
  patch: string;
  mine: ResolvedSide;
  theirs: ResolvedSide;
  myChampion: ChampionInfo;
  enemyChampion: ChampionInfo;
}) {
  const [catalog, myDetail, enemyDetail, headerList] = await Promise.all([
    getCoachCatalog(),
    getChampionDetail(myChampion.key),
    getChampionDetail(enemyChampion.key),
    headers(),
  ]);

  if (!myDetail || !enemyDetail) {
    return <EmptyNote title="That champion's data didn't load">Reload the page to try again.</EmptyNote>;
  }

  const evidence = buildEvidence({
    role,
    me: mine.puuid ? { puuid: mine.puuid, championKey: myChampion.key, matches: mine.matches } : null,
    them: theirs.puuid ? { puuid: theirs.puuid, championKey: enemyChampion.key, matches: theirs.matches } : null,
    finished: new Set(catalog.legendary),
  });

  // Not awaited: the plan streams into its own boundary while Riot's data renders.
  const clientKey = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const planPromise = loadMatchupPlan({
    myChamp: myDetail,
    enemyChamp: enemyDetail,
    role,
    tierBand: mine.tierBand,
    clientKey,
  });

  const notesPromise =
    mine.puuid && mine.matches.length
      ? loadPersonalNotes({
          evidence,
          myChamp: myDetail,
          enemyChamp: enemyDetail,
          role,
          puuid: mine.puuid,
          lastMatchId: mine.matches[0].id,
        })
      : null;

  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<BriefSkeleton />}>
        <PlanBrief dd={dd} me={myDetail} them={enemyDetail} role={role} patch={patch} promise={planPromise} />
      </Suspense>

      {/* The fallback is the Riot-only version of the same card, so the cooldowns
          are on screen immediately and the AI line fills in when the plan lands. */}
      <Suspense fallback={<ThreatCard dd={dd} them={enemyDetail} plan={null} />}>
        <PlanThreat dd={dd} them={enemyDetail} promise={planPromise} />
      </Suspense>

      <Suspense fallback={<PlanSkeleton />}>
        <PlanSections dd={dd} promise={planPromise} />
      </Suspense>

      <EvidencePanel
        dd={dd}
        evidence={evidence}
        me={{ name: myChampion.name, key: myChampion.key }}
        them={{ name: enemyChampion.name, key: enemyChampion.key }}
        role={role}
      />

      {theirs.pool.length > 1 && (
        <PickStrip
          dd={dd}
          picks={theirs.pool}
          title="Their other picks in this lane"
          hrefFor={(key) =>
            `/matchup?region=${region}&champ=${encodeURIComponent(myChampion.name)}&vs=${encodeURIComponent(
              theirs.riotId ? `${theirs.riotId.gameName}#${theirs.riotId.tagLine}` : "",
            )}&pick=${key}&role=${role}`
          }
        />
      )}

      {notesPromise && (
        <Suspense fallback={null}>
          <Notes promise={notesPromise} />
        </Suspense>
      )}

      <EnemyKit them={enemyDetail} mine={myDetail} />

      <p className="text-xs text-muted-foreground">
        The plan is written by a model. Every item, rune and summoner spell in it is checked against patch {patch}{" "}
        game data before it appears; the reasoning is not. Their kit, cooldowns and your record come straight from
        Riot.
      </p>
    </div>
  );
}

async function PlanBrief({
  dd,
  me,
  them,
  role,
  patch,
  promise,
}: {
  dd: StaticData;
  me: ChampionDetail;
  them: ChampionDetail;
  role: Role;
  patch: string;
  promise: Promise<PlanResult>;
}) {
  const result = await promise;
  return (
    <MatchupBrief
      dd={dd}
      me={me}
      them={them}
      role={role}
      patch={patch}
      plan={result.kind === "ok" ? result.plan : null}
    />
  );
}

async function PlanThreat({
  dd,
  them,
  promise,
}: {
  dd: StaticData;
  them: ChampionDetail;
  promise: Promise<PlanResult>;
}) {
  const result = await promise;
  return <ThreatCard dd={dd} them={them} plan={result.kind === "ok" ? result.plan : null} />;
}

async function PlanSections({ dd, promise }: { dd: StaticData; promise: Promise<PlanResult> }) {
  const result = await promise;

  if (result.kind === "no-key") {
    return <CoachErrorNotice error={new CoachError("unauthorized", "No OPENAI_API_KEY set")} />;
  }
  if (result.kind === "error") return <CoachErrorNotice error={result.error} />;

  const plan = result.plan;
  const grid = plan.skillOrder ? expandSkillOrder(plan.skillOrder.firstThree, plan.skillOrder.maxOrder) : [];

  return (
    <div className="flex flex-col gap-6">
      {result.stale && (
        <p className="rounded-md bg-warning-light px-3 py-2 text-sm text-foreground ring-1 ring-inset ring-warning-ring">
          Showing the last plan we generated for this lane — OpenAI is busy right now.
        </p>
      )}
      {result.dropped.length > 0 && (
        <p className="rounded-md bg-card-alt px-3 py-2 text-xs text-muted-foreground ring-1 ring-inset ring-border">
          We dropped {result.dropped.length} suggestion{result.dropped.length === 1 ? "" : "s"} that didn&apos;t
          check out: {result.dropped.join("; ")}.
        </p>
      )}
      <LockIn dd={dd} plan={plan} skillGrid={grid} />
      <BuildPanel dd={dd} plan={plan} />
      <LanePlanPanel plan={plan} />
      <TipsPanel dd={dd} plan={plan} />
    </div>
  );
}

async function Notes({ promise }: { promise: Promise<NotesResult> }) {
  const result = await promise;
  if (result.kind !== "ok") return null;
  return <NotesPanel notes={result.plan} />;
}
