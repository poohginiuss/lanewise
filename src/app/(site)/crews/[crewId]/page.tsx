import { notFound } from "next/navigation";
import {
  ChampionBoardPanel,
  CrewPulsePanel,
  CrewRecordsPanel,
  PairGridPanel,
  ScoreStripPanel,
  SideBalancePanel,
  type PairMode,
} from "@/components/crews/crew-analytics";
import { RemoveButton } from "@/components/crews/crew-controls";
import { Awards, GamesList, Leaderboard, Pairs, ScoreExplainer } from "@/components/crews/crew-views";
import { MemberHistory } from "@/components/crews/member-history";
import { PlayerPicker } from "@/components/crews/player-picker";
import { ReplayUpload } from "@/components/crews/replay-upload";
import { GameImage } from "@/components/lol/game-image";
import { EmptyNote, Panel } from "@/components/lol/states";
import {
  championBoard,
  crewPulse,
  crewRecords,
  memberTimeline,
  pairGrid,
  sideBalance,
  type MemberTimeline,
} from "@/lib/crews/history";
import { crewHref, type CrewParams } from "@/lib/crews/href";
import { crewReport, isSortKey, sortStandings } from "@/lib/crews/ranking";
import { getCrew } from "@/lib/crews/store";
import { MAX_MEMBERS } from "@/lib/crews/types";
import { getStaticData, profileIconUrl } from "@/lib/ddragon";
import { DEFAULT_REGION, getRegion } from "@/lib/riot/regions";

/** The Custom games tab: the crew's own leaderboard, games and members. */
export default async function CrewPage({ params, searchParams }: PageProps<"/crews/[crewId]">) {
  const crew = await getCrew((await params).crewId);
  if (!crew) notFound();
  // The whole tab is driven by the query string, so every view of it is a
  // link someone can share and every link keeps the reader's other choices.
  const query = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
  const sortParam = first(query.sort);
  const sort = isSortKey(sortParam) ? sortParam : "score";
  const member = crew.members.find((m) => m.puuid === first(query.member)) ?? null;
  const pairMode: PairMode = first(query.pairs) === "against" ? "against" : "together";
  const tab: CrewParams = {
    sort: sort === "score" ? undefined : sort,
    member: member?.puuid,
    game: first(query.game) || undefined,
    games: first(query.games) === "all" ? "all" : undefined,
    pairs: pairMode === "against" ? "against" : undefined,
  };

  const region = getRegion(crew.region) ?? DEFAULT_REGION;
  const report = crewReport(crew);
  const timelines = new Map<string, MemberTimeline>(
    crew.members.flatMap((m) => {
      const line = memberTimeline(crew, report, m.puuid);
      return line ? [[m.puuid, line] as const] : [];
    }),
  );
  const timeline = member ? (timelines.get(member.puuid) ?? null) : null;
  const dd = await getStaticData();
  const champions = new Map([...dd.champions.values()].map((c) => [c.id, c]));
  const icons = new Map(
    crew.members.flatMap((m) => (m.icon !== null ? [[m.puuid, profileIconUrl(dd.version, m.icon)] as const] : [])),
  );
  const riotIdKey = (name: string, tag: string) => `${name}#${tag}`.toLowerCase().replace(/\s+/g, "");

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {report.games.length ? (
            <Leaderboard
              standings={sortStandings(report.standings, sort)}
              champions={champions}
              icons={icons}
              sort={sort}
              lastPlace={report.awards.find((award) => award.key === "bottom")?.member.puuid}
              hrefFor={(key) => crewHref(tab, { sort: key === "score" ? null : key })}
            />
          ) : (
            <EmptyNote title={crew.members.length ? "No games yet" : "Start by adding your crew"}>
              {crew.members.length
                ? "Upload the replay files from your custom games and the leaderboard appears here."
                : "Upload a replay from one of your custom games and add its players in one click, or search for members by name."}
            </EmptyNote>
          )}
          {report.games.length > 0 && <Awards awards={report.awards} icons={icons} />}
        </div>

        <aside className="flex min-w-0 flex-col gap-6" aria-label="Manage crew">
          <Panel id="upload" title="Upload games" description="Replays of your custom games (.rofl).">
            <ReplayUpload
              crewId={crew.id}
              members={crew.members.map((m) => ({ riotId: riotIdKey(m.gameName, m.tagLine), replayId: m.replayId }))}
              gameIds={crew.games.map((g) => g.id)}
              region={{ slug: region.slug, label: region.label }}
            />
          </Panel>

          <Panel
            id="members"
            title={`Members (${crew.members.length}/${MAX_MEMBERS})`}
            description="Only add people who agreed to share their custom games with this crew."
          >
            <div className="flex flex-col gap-3">
              <PlayerPicker
                crewId={crew.id}
                region={region.slug}
                defaultTag={region.defaultTag}
                disabled={crew.members.length >= MAX_MEMBERS}
              />
              {crew.members.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {crew.members.map((m) => (
                    <li key={m.puuid} className="flex items-center gap-2 rounded-lg px-1 py-1 text-sm">
                      <GameImage src={icons.get(m.puuid)} alt="" size={28} className="rounded-full" />
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-medium text-foreground">{m.gameName}</span>
                        <span className="text-muted-foreground">#{m.tagLine}</span>
                      </span>
                      <RemoveButton crewId={crew.id} target={m.puuid} kind="member" label={`Remove ${m.gameName}`} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        </aside>
      </div>

      {timeline && (
        <MemberHistory
          dd={dd}
          timeline={timeline}
          champions={champions}
          icons={icons}
          closeHref={crewHref(tab, { member: null })}
          params={tab}
        />
      )}

      <CrewPulsePanel pulse={crewPulse(report.games)} />
      <CrewRecordsPanel records={crewRecords(crew, report.games)} dd={dd} icons={icons} params={tab} />
      <ScoreStripPanel
        standings={report.standings}
        timelines={timelines}
        selected={member?.puuid}
        icons={icons}
        params={tab}
      />

      <PairGridPanel
        grid={pairGrid(crew, report)}
        mode={pairMode}
        hrefFor={(next) => crewHref(tab, { pairs: next === "together" ? null : next })}
        icons={icons}
      />
      <Pairs report={report} icons={icons} />

      <ChampionBoardPanel board={championBoard(crew, report.games)} dd={dd} icons={icons} />
      <SideBalancePanel balance={sideBalance(crew, report.games)} params={tab} />

      <GamesList
        games={report.games}
        champions={champions}
        dd={dd}
        crewId={crew.id}
        openId={tab.game}
        showAll={tab.games === "all"}
      />
      <ScoreExplainer />
    </div>
  );
}
