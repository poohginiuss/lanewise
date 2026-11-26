import Link from "next/link";
import { Flame, Gauge, Star, Swords, type LucideIcon } from "lucide-react";
import { DivergingBar, Meter, SplitBar } from "@/components/lol/charts";
import { GameImage } from "@/components/lol/game-image";
import { ChampionIcon } from "@/components/lol/icons";
import { EmptyNote, Panel } from "@/components/lol/states";
import { gameHref, memberHref, type CrewParams } from "@/lib/crews/href";
import type { MemberGame, MemberTimeline } from "@/lib/crews/history";
import type { ChampionInfo, StaticData } from "@/lib/ddragon";
import { percent } from "@/lib/lol/format";
import { cn } from "@/lib/utils";
import { PartBars, ScoreDotPlot, type ScorePoint } from "./crew-charts";
import { MemberName } from "./crew-views";

/*
  One member's whole run with the crew, opened from the leaderboard as
  `?member=<puuid>`. Replays carry only the end-of-game scoreboard, so this is
  built from a handful of those rows: the tiles say where they stand, the dot
  plot shows every game in order, the bars say what the score was made of, and
  the two tables say which champions and which people the record belongs to.

  Seven games is a small sample and nothing here dresses it up. A rate needs
  three observations behind it or it isn't printed at all — the raw W–L and the
  game count go in its place, because those are the honest numbers at this size.
*/

/** No rate — overall, per champion or per pairing — is printed with less behind it. */
const MIN_FOR_RATE = 3;
/** Points of win rate that fill half a pair bar (DivergingBar's ±2 units). */
const PAIR_SPAN = 0.25;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const gamesWord = (n: number) => plural(n, "game", "games");



const gameLink = (params: CrewParams, gameId: string) => gameHref(params, gameId);
const memberLink = (params: CrewParams, puuid: string) => memberHref(params, puuid);

const LINK_CLASS =
  "rounded-md font-medium text-primary-light-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/* -------------------------------------------------------------------------- */
/* Tiles                                                                       */
/* -------------------------------------------------------------------------- */

function Tile({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-2xl bg-card-alt p-4 ring-1 ring-inset ring-border">
      <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon className="size-4 text-primary-light-foreground" aria-hidden />
        {label}
      </span>
      {children}
    </li>
  );
}

function Hero({ children }: { children: React.ReactNode }) {
  return <span className="font-display text-2xl font-bold text-foreground tabular-nums">{children}</span>;
}

function Note({ children }: { children: React.ReactNode }) {
  return <span className="text-xs text-muted-foreground">{children}</span>;
}

/* -------------------------------------------------------------------------- */
/* The panel                                                                   */
/* -------------------------------------------------------------------------- */

export function MemberHistory({
  dd,
  timeline,
  champions,
  icons,
  closeHref,
  params = {},
}: {
  dd: StaticData;
  timeline: MemberTimeline;
  /** Champion id → its art and name, as the crew page already builds it. */
  champions: Map<string, ChampionInfo>;
  /** PUUID → profile icon URL. */
  icons: Map<string, string>;
  /** Back to the tab with this panel closed. */
  closeHref: string;
  /** The tab state every link must preserve. */
  params?: CrewParams;
}): React.ReactElement {
  const { member, standing, games, best, worst, parts } = timeline;
  const played = games.length;

  const close = (
    <Link href={closeHref} scroll={false} className={cn(LINK_CLASS, "text-sm")}>
      Close
    </Link>
  );
  const subtitle = (
    <span className="flex flex-wrap items-center gap-2">
      <GameImage src={icons.get(member.puuid)} alt="" size={20} className="rounded-full" />
      <span>
        #{member.tagLine} · {played ? `${gamesWord(played)} with the crew` : "no games with the crew"}
      </span>
    </span>
  );

  if (!played) {
    return (
      <Panel id="member" title={member.gameName} description={subtitle} action={close}>
        <EmptyNote title="No games yet">
          {member.gameName} is in the crew but hasn&apos;t turned up in an uploaded replay, so there is
          nothing to chart. Upload a game they played in and this fills out.
        </EmptyNote>
      </Panel>
    );
  }

  const championName = (id: string) => champions.get(id)?.name ?? id;

  // Only three points on the plot are named, and each label carries its number,
  // so the chart itself states its own extremes. Best and worst are set first:
  // when the newest game is also one of them it keeps the stronger word.
  const labels = new Map<number, string>();
  if (played > 1 && best) labels.set(best.ownIndex, `best ${best.score}`);
  if (played > 1 && worst) labels.set(worst.ownIndex, `worst ${worst.score}`);
  const latest = games[played - 1];
  if (!labels.has(latest.ownIndex)) labels.set(latest.ownIndex, `latest ${latest.score}`);

  const points: ScorePoint[] = games.map((game) => ({
    ownIndex: game.ownIndex,
    score: game.score,
    win: game.win,
    mvp: game.mvp,
    gameId: game.gameId,
    title: gameTitle(game, championName(game.champion)),
    label: labels.get(game.ownIndex),
  }));

  return (
    <Panel id="member" title={member.gameName} description={subtitle} action={close}>
      <div className="flex flex-col gap-6">
        <Summary timeline={timeline} crewSize={crewSizeFrom(standing.rank, icons)} params={params} />

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-6">
            <section aria-labelledby="member-games-title" className="flex flex-col gap-2">
              <h3 id="member-games-title" className="text-sm font-semibold text-foreground">
                Every game, oldest first
              </h3>
              <ScoreDotPlot points={points} />
              <p className="text-[11px] text-muted-foreground">
                {gamesWord(played)} with the crew, numbered in the order they were played — never by the
                replay&apos;s save time.{" "}
                {played <= 4 && "At this many games the dots are the data, not a trend: read each on its own."}
              </p>
            </section>

            <section aria-labelledby="member-parts-title" className="flex flex-col gap-2">
              <h3 id="member-parts-title" className="text-sm font-semibold text-foreground">
                Where your score comes from
              </h3>
              <PartBars
                parts={parts.map((part) => ({
                  key: part.key,
                  label: part.label,
                  // Parts arrive as a 0–1 share of the lobby; the bars read 0–100.
                  value: part.value * 100,
                  weight: part.weight,
                }))}
                caption={`Averaged over your ${gamesWord(played)}.`}
              />
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            <ChampionTable dd={dd} timeline={timeline} champions={champions} />
            <PairTable timeline={timeline} icons={icons} params={params} />
          </div>
        </div>
      </div>
    </Panel>
  );
}

/** The spoken and hovered name of one game, carrying every number it draws. */
function gameTitle(game: MemberGame, champion: string): string {
  const badge = game.mvp ? " · MVP" : game.ace ? " · ACE" : "";
  return `Game ${game.ownIndex} · ${champion} · ${game.win ? "Won" : "Lost"} · ${game.kills}/${game.deaths}/${game.assists} · score ${game.score}${badge}`;
}

/**
 * The crew's size isn't on the timeline, so the rank's denominator comes from
 * the icon map, which the tab builds with one entry per member. It is only
 * trusted when it can actually hold this member's rank; otherwise the tile
 * prints the rank on its own rather than an "of N" that might be wrong.
 */
function crewSizeFrom(rank: number | null, icons: Map<string, string>): number | null {
  return rank !== null && icons.size >= rank ? icons.size : null;
}

/* -------------------------------------------------------------------------- */
/* Tile row                                                                    */
/* -------------------------------------------------------------------------- */

function Summary({ timeline, crewSize, params }: { timeline: MemberTimeline; crewSize: number | null; params: CrewParams }): React.ReactElement {
  const { standing, games, best, worst, streak } = timeline;
  const played = games.length;
  const losses = played - standing.wins;
  const score = Math.round(standing.score ?? 50);
  const rank = standing.rank;
  // Under three games every rate on this row is one result's worth of noise.
  const rate = played >= MIN_FOR_RATE ? standing.winRate : null;

  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile icon={Gauge} label="Crew score">
          <Hero>{score}</Hero>
          <Meter value={score} max={100} />
          <Note>
            {rank === null
              ? "Unranked"
              : crewSize === null
                ? `Rank ${rank} in the crew`
                : `Rank ${rank} of ${crewSize}`}
            {played < MIN_FOR_RATE && " · blended toward 50 until 3 games"}
          </Note>
        </Tile>

        <Tile icon={Swords} label="Record">
          <Hero>
            {standing.wins}–{losses}
          </Hero>
          <Note>
            {rate !== null
              ? `${percent(rate)} of ${gamesWord(played)}`
              : `${gamesWord(played)} — too few for a win rate`}
          </Note>
        </Tile>

        <Tile icon={Star} label="Best of the lobby">
          <Hero>{standing.mvps}</Hero>
          <Note>
            {plural(standing.mvps, "MVP", "MVPs")} · {plural(standing.aces, "ACE", "ACEs")}
          </Note>
          <Note>Top score on the winning side, and on the losing one.</Note>
        </Tile>

        <Tile icon={Flame} label="Current streak">
          <Hero>{streak ? `${streak.win ? "W" : "L"}${streak.length}` : "—"}</Hero>
          <Note>
            {streak
              ? `${streak.win ? plural(streak.length, "win", "wins") : plural(streak.length, "loss", "losses")} in a row`
              : "No games yet"}
          </Note>
        </Tile>
      </ul>

      {best && worst && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {played > 1 ? (
            <>
              <Link href={gameLink(params, best.gameId)} className={LINK_CLASS}>
                Best game · score {best.score}
              </Link>
              <span className="tabular-nums">
                game {best.ownIndex} of {played}, {best.win ? "won" : "lost"}
              </span>
              <Link href={gameLink(params, worst.gameId)} className={LINK_CLASS}>
                Worst game · score {worst.score}
              </Link>
              <span className="tabular-nums">
                game {worst.ownIndex} of {played}, {worst.win ? "won" : "lost"}
              </span>
            </>
          ) : (
            <Link href={gameLink(params, best.gameId)} className={LINK_CLASS}>
              Their only game so far · score {best.score}
            </Link>
          )}
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Champions                                                                   */
/* -------------------------------------------------------------------------- */

function ChampionTable({
  dd,
  timeline,
  champions,
}: {
  dd: StaticData;
  timeline: MemberTimeline;
  champions: Map<string, ChampionInfo>;
}): React.ReactElement {
  const rows = timeline.champions;
  const thin = rows.filter((row) => row.games < MIN_FOR_RATE).length;

  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-foreground">Champions</span>
        <span className="text-xs text-muted-foreground">
          {plural(rows.length, "champion", "champions")} across {gamesWord(timeline.games.length)},
          most-played first.
          {thin > 0 &&
            ` ${thin === rows.length ? "Every one of them has" : `${thin} of them have`} fewer than ${MIN_FOR_RATE} picks, so no win rate or average score is shown there.`}
        </span>
      </figcaption>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[30rem] text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="text-left">
              <th scope="col" className="pb-2 font-medium">
                Champion
              </th>
              <th scope="col" className="pb-2 pl-3 text-right font-medium">
                Games
              </th>
              <th scope="col" className="w-28 pb-2 pl-3 font-medium">
                W–L
              </th>
              <th scope="col" className="pb-2 pl-3 text-right font-medium">
                Win rate
              </th>
              <th scope="col" className="pb-2 pl-3 text-right font-medium">
                Score
              </th>
              <th scope="col" className="pb-2 pl-3 text-right font-medium">
                KDA
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              // One or two picks can't carry a percentage, and an average of
              // two scores is just those two scores: the row keeps its W–L.
              const enough = row.games >= MIN_FOR_RATE;
              const info = champions.get(row.champion);
              return (
                <tr key={row.champion} className={cn("border-t border-border/60", !enough && "text-muted-foreground")}>
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    <span className="flex min-w-0 items-center gap-2">
                      <ChampionIcon dd={dd} id={info?.key ?? null} size={24} />
                      <span className={cn("min-w-0 truncate", enough && "font-medium text-foreground")}>
                        {info?.name ?? row.champion}
                      </span>
                    </span>
                  </th>
                  <td className="py-2 pl-3 text-right tabular-nums">{row.games}</td>
                  <td className="py-2 pl-3">
                    <SplitBar left={row.wins} right={row.games - row.wins} leftLabel="W" rightLabel="L" />
                  </td>
                  <td className="py-2 pl-3 text-right tabular-nums">{enough ? percent(row.wins / row.games) : "—"}</td>
                  <td className={cn("py-2 pl-3 text-right tabular-nums", enough && "text-foreground")}>
                    {enough ? Math.round(row.score) : "—"}
                  </td>
                  <td className="py-2 pl-3 text-right tabular-nums">{row.kda.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Score is the mean of that champion&apos;s game scores on the same 0–100 lobby scale; KDA counts
        every kill, death and assist across those games rather than averaging ratios.
      </p>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* With and against                                                            */
/* -------------------------------------------------------------------------- */

function PairTable({ timeline, icons, params }: { timeline: MemberTimeline; icons: Map<string, string>; params: CrewParams }): React.ReactElement {
  const { member, standing, pairs } = timeline;
  // The bar reads a pairing against this member's usual rate, so both sides of
  // that comparison need three games behind them before anything is drawn.
  const usual = standing.games >= MIN_FOR_RATE ? standing.winRate : null;
  const anyBar = pairs.some((pair) => pair.withGames >= MIN_FOR_RATE);

  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-foreground">With and against</span>
        <span className="text-xs text-muted-foreground">
          Every member {member.gameName} has shared a game with, most games first.{" "}
          {usual !== null && anyBar
            ? `The bar sets their win rate on your team against your usual ${percent(usual)}; a full bar is ${Math.round(PAIR_SPAN * 100)} points either way.`
            : "No pairing has three games together yet, so these are raw records, not rates."}
        </span>
      </figcaption>
      {pairs.length ? (
        <ul className="flex flex-col">
          {pairs.map((pair) => {
            const { other } = pair;
            const enough = pair.withGames >= MIN_FOR_RATE;
            const rate = pair.withGames ? pair.withWins / pair.withGames : 0;
            return (
              <li
                key={other.puuid}
                className="flex flex-col gap-1.5 border-t border-border/60 py-2.5 first:border-t-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <Link href={memberLink(params, other.puuid)} className={cn(LINK_CLASS, "min-w-0")}>
                    <MemberName member={other} iconUrl={icons.get(other.puuid)} size={24} />
                  </Link>
                  <span className="shrink-0 text-xs tabular-nums">
                    {pair.withGames ? (
                      <>
                        <span className="font-semibold text-foreground">
                          {pair.withWins}–{pair.withGames - pair.withWins}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          together{enough ? ` · ${percent(rate)}` : ""}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">— together</span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    {usual !== null && enough ? (
                      <DivergingBar score={((rate - usual) / PAIR_SPAN) * 2} />
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        {pair.withGames
                          ? `${gamesWord(pair.withGames)} together — too few to compare`
                          : "Never on the same team"}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {pair.vsGames ? `${pair.vsWins}–${pair.vsGames - pair.vsWins} against` : "— against"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          No other member has been in one of these games yet.
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">
        &ldquo;Together&rdquo; counts games on the same team, &ldquo;against&rdquo; games on opposite
        sides, so a member can appear in both — and a dash is a finding of its own: it says these two have
        never been drawn that way.
      </p>
    </figure>
  );
}
