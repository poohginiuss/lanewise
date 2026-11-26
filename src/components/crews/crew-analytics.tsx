import Link from "next/link";
import {
  Coins,
  Eye,
  Flame,
  Hourglass,
  Scale,
  Skull,
  Snowflake,
  Sprout,
  Star,
  Swords,
  Timer,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { DivergingBar, LegendDot, SplitBar } from "@/components/lol/charts";
import { GameImage } from "@/components/lol/game-image";
import { Panel } from "@/components/lol/states";
import { gameHref, memberHref, type CrewParams } from "@/lib/crews/href";
import type {
  BalanceReport,
  BalanceRow,
  CrewPulse,
  CrewRecord,
  MemberTimeline,
  PairGrid,
  championBoard,
} from "@/lib/crews/history";
import { sortStandings, type Standing } from "@/lib/crews/ranking";
import type { ChampionInfo, StaticData } from "@/lib/ddragon";
import { cn } from "@/lib/utils";
import { ScoreAxis, ScoreStrip, TintGrid, type ScoreDot } from "./crew-charts";
import { LocalDate } from "./crew-controls";
import { MemberName } from "./crew-views";

/*
  The analytics half of the Custom games tab. A crew has a handful of replays
  and nothing else — no timeline, no gold graph, no objectives — so everything
  below is read off end-of-game scoreboards by `lib/crews/history`.

  That thinness sets the rules here. Every panel has a sample-size gate and
  renders nothing at all until it is met; side balance is the exception, and
  says what it is waiting for, because "the teams were stacked" is a claim
  people make out loud. Percentages wait for three observations and a
  blue-side rate for twelve. Colour follows the result — primary won, danger
  lost — and never the rank, so the one ranked magnitude here (champion
  picks) uses a neutral hue instead. Every value drawn is printed within
  arm's reach of its own mark.
*/

/** Below this many games a blue-side share is noise wearing a percent sign. */
const BLUE_SIDE_GAMES = 12;
/** One game makes a strip plot of one dot per row: a table, drawn badly. */
const MIN_GAMES_FOR_SPREAD = 2;
/** Up to here the dots are few enough to need saying so out loud. */
const RAW_DOTS_GAMES = 3;
const MIN_GAMES_FOR_PAIRS = 3;
const MIN_GAMES_FOR_CHAMPIONS = 2;
/** Win rate and average score need this many picks before they are printed. */
const MIN_PICKS_FOR_RATES = 3;
/** Rows before the single-pick tail stops being worth the scroll. */
const MAX_CHAMPION_ROWS = 24;
const MIN_JUDGED_GAMES = 8;
/** Faces in the "played by" column before the rest become a count. */
const MAX_SEATS = 4;
/** Crew-score points that fill half a `DivergingBar` (it saturates at ±2). */
const GAP_SCALE = 10;

const pct = (value: number) => `${Math.round(value * 100)}%`;

const clock = (seconds: number) => {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/** Thousands separators without an Intl dependency, so server and client agree. */
const grouped = (value: number) => Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** A signed gap, with a real minus sign so the column lines up under tabular-nums. */
const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}`;

/**
 * Replays name champions by their Data Dragon id ("MonkeyKing") while the
 * static data is keyed by numeric key, so these panels need their own index.
 */
function championIndex(dd: StaticData): Map<string, ChampionInfo> {
  return new Map([...dd.champions.values()].map((champion) => [champion.id, champion]));
}

function Champ({ champions, id, size = 24 }: { champions: Map<string, ChampionInfo>; id: string; size?: number }) {
  const info = champions.get(id);
  return <GameImage src={info?.image} alt="" title={info?.name ?? id} size={size} />;
}

/** The headline-number tile the crew pages share. */
function Tile({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-xl bg-card-alt p-4 ring-1 ring-inset ring-border">
      <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Icon className="size-4 text-primary-light-foreground" aria-hidden />
        {label}
      </span>
      {children}
    </li>
  );
}

function Hero({ children, unit }: { children: React.ReactNode; unit?: string }) {
  return (
    <span className="font-display text-2xl font-bold text-foreground tabular-nums">
      {children}
      {unit && <span className="ml-1.5 font-sans text-sm font-medium text-muted-foreground">{unit}</span>}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Crew pulse                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * The crew's habits in four numbers. Gold is per player per minute because a
 * 4v4 lobby earns less than a 5v5 one — dividing by a fixed ten would make
 * every crew that isn't five-a-side look poor.
 */
export function CrewPulsePanel({ pulse }: { pulse: CrewPulse }) {
  if (pulse.games < 1) return null;
  const { close, clear, stomp } = pulse.closeness;
  const enoughForRate = pulse.games >= BLUE_SIDE_GAMES;

  return (
    <Panel
      id="pulse"
      title="Crew pulse"
      description={`How ${pulse.lobbySizes || "these"} customs actually play out, read off the final scoreboards.`}
    >
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile icon={Timer} label="Games and length">
          <Hero unit={pulse.games === 1 ? "game" : "games"}>{pulse.games}</Hero>
          <span className="text-sm text-muted-foreground tabular-nums">
            Median {clock(pulse.medianSeconds)} · shortest {clock(pulse.shortestSeconds)} · longest{" "}
            {clock(pulse.longestSeconds)}
          </span>
        </Tile>

        <Tile icon={Swords} label="Kills per minute">
          <Hero unit="per minute">{pulse.killsPerMinute.toFixed(1)}</Hero>
          <span className="text-sm text-muted-foreground">Both teams together, across every game.</span>
        </Tile>

        <Tile icon={Coins} label="Gold per player">
          <Hero unit="per minute">{grouped(pulse.goldPerPlayerPerMinute)}</Hero>
          <span className="text-sm text-muted-foreground">
            Divided by the players actually in the lobby, never by a fixed ten.
          </span>
        </Tile>

        <Tile icon={Scale} label="How games end">
          <Hero unit={`of ${pulse.games} close`}>{close}</Hero>
          <span className="text-sm text-muted-foreground tabular-nums">
            {clear} clear · {plural(stomp, "stomp")}
          </span>
          <span className="text-xs text-muted-foreground">
            Split by the winner&apos;s share of all the gold — the only lead a scoreboard can show.
          </span>
        </Tile>
      </ul>

      <p className="mt-4 text-sm text-muted-foreground">
        Blue side has won {pulse.blueWins} of {plural(pulse.games, "game")}
        {enoughForRate ? ` (${pct(pulse.blueWins / pulse.games)})` : ""}.{" "}
        {enoughForRate
          ? "Sides are handed out by the lobby, so a split that lasts is worth a look."
          : `That stays a count: a side advantage needs ${BLUE_SIDE_GAMES} games before a percentage means anything.`}
      </p>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Records                                                                     */
/* -------------------------------------------------------------------------- */

const RECORD_ICON: Record<string, LucideIcon> = {
  kills: Swords,
  damage: Flame,
  score: Star,
  vision: Eye,
  csPerMinute: Sprout,
  cc: Snowflake,
  deaths: Skull,
  length: Hourglass,
};

/**
 * The crew's high scores. A record is a number, and a chart of one bar is a
 * number made harder to read — so these are tiles, and they are the one panel
 * that already looks right on the day the first replay lands.
 */
export function CrewRecordsPanel({
  records,
  dd,
  icons,
  params,
}: {
  records: CrewRecord[];
  dd: StaticData;
  icons: Map<string, string>;
  /** The tab state every link must preserve. */
  params?: CrewParams;
}) {
  if (!records.length) return null;
  const champions = championIndex(dd);

  return (
    <Panel id="records" title="Records" description="The single best game for each of these, since the crew started.">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {records.map((record) => {
          const Icon = RECORD_ICON[record.key] ?? Trophy;
          const bad = record.tone === "bad";
          return (
            <li key={record.key} className="min-w-0">
              <Link
                href={gameHref(params, record.gameId)}
                className={cn(
                  "flex h-full flex-col gap-2 rounded-xl p-4 ring-1 ring-inset transition-colors",
                  bad
                    ? "bg-danger-light ring-danger-ring hover:bg-danger-light-hover"
                    : "bg-card-alt ring-border hover:bg-secondary-light",
                )}
              >
                <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <Icon
                    className={cn("size-4", bad ? "text-danger-light-foreground" : "text-primary-light-foreground")}
                    aria-hidden
                  />
                  {record.label}
                </span>
                <span className="font-display text-xl font-bold text-foreground tabular-nums">{record.value}</span>
                <span className="flex min-w-0 items-center gap-2 text-sm">
                  <Champ champions={champions} id={record.player.champion} />
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {record.member?.gameName ?? record.player.gameName}
                    {!record.member && <span className="font-normal text-muted-foreground"> (guest)</span>}
                  </span>
                  {/* Members keep their profile icon here; guests have none. */}
                  {record.member && (
                    <GameImage
                      src={icons.get(record.member.puuid)}
                      alt=""
                      size={20}
                      className="ml-auto rounded-full"
                    />
                  )}
                </span>
                <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-1 text-xs text-muted-foreground">
                  Game {record.gameIndex} · <LocalDate timestamp={record.playedAt} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Every game, every player                                                    */
/* -------------------------------------------------------------------------- */

/**
 * One row per member, one dot per game they played, all on the same 0–100
 * scale with a single axis behind them. The order is crew score and only crew
 * score: re-sorting the leaderboard above must not make these dots jump, or
 * two readings of the same strip would disagree.
 */
export function ScoreStripPanel({
  standings,
  timelines,
  selected,
  icons,
  params,
}: {
  /** Any order — the strip re-sorts to crew score itself. */
  standings: Standing[];
  /** Each member's history, keyed by PUUID. */
  timelines: Map<string, MemberTimeline>;
  /** PUUID of the member whose history is open, if any. */
  selected?: string;
  icons?: Map<string, string>;
  /** The tab state every link must preserve. */
  params?: CrewParams;
}) {
  const rows = sortStandings(standings, "score");

  // The crew's game count, gathered from the rows themselves: one game counts
  // once, however many members were in it.
  const played = new Set<string>();
  for (const standing of rows) {
    for (const game of timelines.get(standing.member.puuid)?.games ?? []) played.add(game.gameId);
  }
  const total = played.size;
  if (total < MIN_GAMES_FOR_SPREAD) return null;

  return (
    <Panel
      id="spread"
      title="Every game, every player"
      description="One dot per game, on the same 0–100 scale as the leaderboard. Rows stay in crew-score order."
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <LegendDot className="bg-primary" label="Won" />
          <LegendDot className="bg-danger" label="Lost" />
          <span className="text-xs text-muted-foreground">
            The caret under a row is that member&apos;s crew score.
          </span>
        </div>

        {/* Drawn once for the whole column rather than repeated on every row. */}
        <div className="grid gap-x-4 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,9rem)]">
          <span className="hidden sm:block" />
          <ScoreAxis />
          <span className="hidden self-end pb-2 text-right text-[10px] leading-none tracking-wide text-muted-foreground uppercase sm:block">
            Games · crew score
          </span>
        </div>

        <ul className="flex flex-col gap-3">
          {rows.map((standing) => {
            const games = timelines.get(standing.member.puuid)?.games ?? [];
            const dots: ScoreDot[] = games.map((game) => ({
              score: game.score,
              win: game.win,
              gameId: game.gameId,
              index: game.ownIndex,
              title: `Game ${game.index} of ${total}: score ${game.score}, ${game.win ? "won" : "lost"}`,
            }));
            const open = standing.member.puuid === selected;

            return (
              <li
                key={standing.member.puuid}
                className="grid gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,9rem)] sm:items-center"
              >
                <Link
                  href={memberHref(params, standing.member.puuid)}
                  scroll={false}
                  aria-current={open ? "true" : undefined}
                  className={cn(
                    "flex min-w-0 items-center rounded-md text-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    open && "font-semibold",
                  )}
                >
                  <MemberName member={standing.member} iconUrl={icons?.get(standing.member.puuid)} size={24} />
                </Link>

                {games.length ? (
                  <ScoreStrip dots={dots} score={standing.score} />
                ) : (
                  // An empty track keeps the row aligned with the axis above.
                  <span className="flex h-[22px] items-center px-[6px]">
                    <span aria-hidden className="block h-1.5 w-full rounded-full bg-secondary" />
                  </span>
                )}

                {games.length ? (
                  <span className="flex items-baseline justify-between gap-3 sm:justify-end">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {games.length} of {total} games
                    </span>
                    <span className="font-display text-base font-bold text-foreground tabular-nums">
                      {standing.score === null ? "—" : Math.round(standing.score)}
                    </span>
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground sm:text-right">No games yet</span>
                )}
              </li>
            );
          })}
        </ul>

        {total <= RAW_DOTS_GAMES && (
          <p className="text-xs text-muted-foreground">
            {plural(total, "game")} in, so each row is the games themselves, not a trend — nothing here is averaged or
            fitted.
          </p>
        )}
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* With and against                                                            */
/* -------------------------------------------------------------------------- */

export type PairMode = "together" | "against";

const PAIR_MODES: { key: PairMode; label: string }[] = [
  { key: "together", label: "Together" },
  { key: "against", label: "Against" },
];

const PAIR_TEXT: Record<PairMode, { caption: string; legend: string }> = {
  together: {
    caption: "Wins and losses for every pair that has shared a team.",
    legend: "Each cell is the pair's record together.",
  },
  against: {
    caption: "Head to head: each cell is the row player's record against the column player.",
    legend: "Each cell is the row player's wins–losses.",
  },
};

/**
 * The whole with/against matrix. Rows and columns are fixed in crew-score
 * order by `pairGrid`, so a cell means the same thing on a second look, and
 * the two views are links rather than a toggle — the tab keeps its state in
 * the URL and works with JavaScript off.
 */
export function PairGridPanel({
  grid,
  mode,
  hrefFor,
  icons,
}: {
  grid: PairGrid;
  mode: PairMode;
  /** The tab's URL with the grid switched, so the nav keeps the rest of the state. */
  hrefFor: (mode: PairMode) => string;
  icons: Map<string, string>;
}) {
  // The grid carries no game count of its own. One pair's together plus
  // against total is the number of games both of them were in, which can
  // never be more than the crew has played — a safe floor to gate on.
  const met = Math.max(
    0,
    ...grid.members.flatMap((_, i) =>
      grid.members.map((__, j) => (i === j ? 0 : grid.together[i][j].games + grid.against[i][j].games)),
    ),
  );
  if (met < MIN_GAMES_FOR_PAIRS) return null;

  const cells = mode === "together" ? grid.together : grid.against;
  const text = PAIR_TEXT[mode];
  const [first, second] = grid.neverTogether[0] ?? [];

  return (
    <Panel
      id="pairs"
      title="With and against"
      description="Who the crew keeps winning beside, and who keeps beating them."
      action={
        <nav aria-label="Pair grid" className="flex flex-wrap gap-1">
          {PAIR_MODES.map(({ key, label }) => (
            <Link
              key={key}
              href={hrefFor(key)}
              scroll={false}
              aria-current={key === mode ? "true" : undefined}
              className={cn(
                "rounded-md px-2 py-1 text-xs font-medium transition-colors",
                key === mode
                  ? "bg-primary-light text-primary-light-foreground"
                  : "text-muted-foreground hover:bg-secondary-light hover:text-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
      }
    >
      <TintGrid
        caption={text.caption}
        legend={text.legend}
        headers={grid.members.map((member) => ({
          key: member.puuid,
          label: member.gameName,
          icon: icons.get(member.puuid),
          srLabel: `${member.gameName}#${member.tagLine}`,
        }))}
        rows={grid.members.map((member, i) => ({
          key: member.puuid,
          label: member.gameName,
          icon: icons.get(member.puuid),
          srLabel: `${member.gameName}#${member.tagLine}`,
          // The diagonal is a member against themselves: no cell at all.
          cells: grid.members.map((__, j) => (i === j ? null : cells[i][j])),
        }))}
      />
      <p className="mt-3 text-sm text-muted-foreground">
        {first && second
          ? `${first.gameName} and ${second.gameName} have never been on the same team${
              grid.neverTogether.length > 1
                ? `, and ${plural(grid.neverTogether.length - 1, "other pair")} never have either`
                : ""
            }.`
          : "Every pair in the crew has shared a team at least once."}
      </p>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Champion board                                                              */
/* -------------------------------------------------------------------------- */

export type ChampionBoard = ReturnType<typeof championBoard>;

/**
 * Every champion the crew has picked. The picks bar is a single neutral hue
 * on purpose: primary and danger mean won and lost everywhere else on this
 * tab, and a count of picks is neither.
 */
export function ChampionBoardPanel({
  board,
  dd,
  icons,
}: {
  board: ChampionBoard;
  dd: StaticData;
  icons: Map<string, string>;
}) {
  // The board has no game count either, so it comes from the busiest seat:
  // whoever plays every custom has exactly the crew's game total, and nobody
  // can have more than it.
  const seats = new Map<string, number>();
  for (const row of board.rows) {
    for (const seat of row.players) {
      const id = seat.member?.puuid ?? `guest:${seat.name}`;
      seats.set(id, (seats.get(id) ?? 0) + seat.games);
    }
  }
  const games = Math.max(0, ...seats.values());
  if (!board.rows.length || games < MIN_GAMES_FOR_CHAMPIONS) return null;

  const champions = championIndex(dd);
  const mostPicks = Math.max(1, ...board.rows.map((row) => row.picks));
  // A season of customs runs to a hundred champions; the tail is all single
  // picks, and the count of those is already in the line above the table.
  const shown = board.rows.slice(0, MAX_CHAMPION_ROWS);
  const hidden = board.rows.length - shown.length;

  return (
    <Panel id="champions" title="Champion board" description="Every champion the crew has picked, guests included.">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="font-display text-lg font-bold text-foreground">
            {plural(board.distinct, "champion")} across {plural(games, "game")}; {board.onceOnly} of them picked once.
          </p>
          <p className="text-sm text-muted-foreground">
            {board.shared === 0
              ? "No champion has been picked by more than one player yet."
              : board.shared === 1
                ? "One champion has been picked by more than one player."
                : `${board.shared} champions have been picked by more than one player.`}
          </p>
        </div>

        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="text-left">
                <th scope="col" className="pb-2 font-medium">
                  Champion
                </th>
                <th scope="col" className="w-40 pb-2 pl-3 font-medium">
                  Picks
                </th>
                <th scope="col" className="w-44 pb-2 pl-3 font-medium">
                  Won–lost
                </th>
                <th scope="col" className="w-24 pb-2 pl-3 text-right font-medium">
                  Avg score
                </th>
                <th scope="col" className="w-32 pb-2 pl-3 font-medium">
                  Played by
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => {
                const thin = row.picks < MIN_PICKS_FOR_RATES;
                const extra = row.players.length - MAX_SEATS;
                return (
                  <tr key={row.champion} className="border-t border-border/60">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      <span className="flex min-w-0 items-center gap-2">
                        <Champ champions={champions} id={row.champion} />
                        <span className="min-w-0 truncate font-medium text-foreground">
                          {champions.get(row.champion)?.name ?? row.champion}
                        </span>
                      </span>
                    </th>
                    <td className="py-2 pl-3">
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="h-2 min-w-8 flex-1 rounded-full bg-secondary">
                          <span
                            className="block h-full rounded-full bg-muted-foreground/45"
                            style={{ width: `${(row.picks / mostPicks) * 100}%` }}
                          />
                        </span>
                        <span className="w-6 shrink-0 text-right font-semibold text-foreground tabular-nums">
                          {row.picks}
                        </span>
                      </span>
                    </td>
                    <td className="py-2 pl-3">
                      <SplitBar left={row.wins} right={row.picks - row.wins} leftLabel="W" rightLabel="L" />
                      {!thin && (
                        <span className="mt-1 block text-[11px] text-muted-foreground tabular-nums">
                          {pct(row.wins / row.picks)} of {row.picks} picks
                        </span>
                      )}
                    </td>
                    <td className="py-2 pl-3 text-right tabular-nums">
                      {thin ? (
                        <span className="text-muted-foreground" title={`Fewer than ${MIN_PICKS_FOR_RATES} picks`}>
                          —
                        </span>
                      ) : (
                        <span className="font-semibold text-foreground">{Math.round(row.score)}</span>
                      )}
                    </td>
                    <td className="py-2 pl-3">
                      <span className="flex items-center gap-1">
                        {row.players.slice(0, MAX_SEATS).map((seat) => (
                          <GameImage
                            key={seat.member?.puuid ?? seat.name}
                            src={seat.member ? icons.get(seat.member.puuid) : undefined}
                            alt={seat.name}
                            title={`${seat.name}${seat.member ? "" : " (guest)"} · ${plural(seat.games, "game")}`}
                            size={22}
                            className="rounded-full"
                          />
                        ))}
                        {extra > 0 && <span className="text-xs text-muted-foreground tabular-nums">+{extra}</span>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-muted-foreground">
          {hidden > 0 && `Showing the ${shown.length} most-picked of ${board.rows.length}. `}
          The picks bar is one neutral hue because it counts picks, not results. Win rate and average score are left off
          below {MIN_PICKS_FOR_RATES} picks — the raw record stays.
        </p>
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Side balance                                                                */
/* -------------------------------------------------------------------------- */

function BalanceChip({ gap }: { gap: number }) {
  const label = gap > 0 ? "Favourite won" : gap < 0 ? "Upset" : "Even on paper";
  return (
    <span
      className={cn(
        "rounded px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        gap > 0
          ? "bg-primary-light text-primary-light-foreground"
          : gap < 0
            ? "bg-danger-light text-danger-light-foreground"
            : "bg-secondary text-secondary-foreground",
      )}
    >
      {label}
    </span>
  );
}

function BalanceCallout({ label, row, params }: { label: string; row: BalanceRow; params?: CrewParams }) {
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-xl bg-card-alt p-4 ring-1 ring-inset ring-border">
      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
      <Hero unit="point gap">{Math.abs(row.gap).toFixed(1)}</Hero>
      <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Link href={gameHref(params, row.gameId)} className="font-medium text-foreground hover:underline">
          Game {row.index}
        </Link>
        <LocalDate timestamp={row.playedAt} />
        <span className="tabular-nums">
          {row.sizes[100]}v{row.sizes[200]}
        </span>
        <BalanceChip gap={row.gap} />
      </span>
    </li>
  );
}

/**
 * A look back at games already played: were the two sides close on paper? A
 * player's strength is their mean crew score in every OTHER game, so the game
 * being judged cannot vouch for its own teams. This is a fairness check on the
 * crew's private score after the fact — never a forecast — and it is the one
 * panel that speaks up when its gate is unmet, because "the teams were
 * stacked" is a claim people make at the table.
 */
export function SideBalancePanel({ balance, params }: { balance: BalanceReport; params?: CrewParams }) {
  if (balance.judged < MIN_JUDGED_GAMES) {
    return (
      <Panel id="balance" title="Were the teams even?">
        <p className="text-sm text-muted-foreground">
          Team balance needs {MIN_JUDGED_GAMES} judged games — {balance.judged} so far.
        </p>
      </Panel>
    );
  }

  const { rows, judged, favouriteWins, meanGap, fairest, mostLopsided } = balance;

  return (
    <Panel
      id="balance"
      title="Were the teams even?"
      description="A look back at games already played, scored with the crew's own numbers."
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-foreground">
          The stronger side on paper won{" "}
          <strong className="font-semibold tabular-nums">
            {favouriteWins} of {judged}
          </strong>{" "}
          judged games; the average gap was{" "}
          <strong className="font-semibold tabular-nums">{plural(Math.round(meanGap), "point")}</strong>.
        </p>

        <ul className="grid gap-3 sm:grid-cols-2">
          {fairest && <BalanceCallout label="Fairest game" row={fairest} params={params} />}
          {mostLopsided && <BalanceCallout label="Most lopsided" row={mostLopsided} params={params} />}
        </ul>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <LegendDot className="bg-primary" label="Favourite won (bar runs right)" />
          <LegendDot className="bg-danger" label="Upset (bar runs left)" />
          <span className="text-xs text-muted-foreground">
            A bar filling its half is a gap of {GAP_SCALE * 2} crew-score points.
          </span>
        </div>

        <ol className="flex flex-col gap-0.5">
          {rows.map((row) => (
            <li key={row.gameId}>
              <Link
                href={gameHref(params, row.gameId)}
                className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md px-2 py-2 transition-colors hover:bg-secondary-light"
              >
                <span className="flex w-24 shrink-0 flex-col">
                  <span className="text-xs font-medium text-foreground tabular-nums">Game {row.index}</span>
                  <span className="text-[11px] text-muted-foreground">
                    <LocalDate timestamp={row.playedAt} />
                  </span>
                </span>
                <span className="min-w-[5rem] flex-1">
                  <DivergingBar score={row.gap / GAP_SCALE} />
                </span>
                <span className="w-12 shrink-0 text-right text-xs font-semibold text-foreground tabular-nums">
                  {signed(row.gap)}
                </span>
                <BalanceChip gap={row.gap} />
              </Link>
            </li>
          ))}
        </ol>

        <p className="text-xs text-muted-foreground">
          A player&apos;s strength for a game is their average crew score in every other game, blended towards the
          middle, so the game being judged cannot vouch for its own teams; guests have no history here and are left out.
          This is a retrospective fairness check on the crew&apos;s own private score — it is not a prediction of
          anything, and it is not a skill rating.
        </p>
      </div>
    </Panel>
  );
}
