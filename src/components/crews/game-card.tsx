import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { LegendDot, SplitBar } from "@/components/lol/charts";
import { ChampionIcon, ItemIcon } from "@/components/lol/icons";
import { memberHref, type CrewParams } from "@/lib/crews/href";
import { gameFacts, gameLine } from "@/lib/crews/history";
import { SCORE_PARTS, gameBreakdown, type GameView, type PartKey } from "@/lib/crews/ranking";
import type { CrewGamePlayer } from "@/lib/crews/types";
import type { ChampionInfo, StaticData } from "@/lib/ddragon";
import { POSITION_LABEL, toPosition } from "@/lib/lol/model";
import { cn } from "@/lib/utils";
import { LocalDate, RemoveButton } from "./crew-controls";

/*
  One custom game, expandable. A replay carries nothing but the end-of-game
  scoreboard, so this card is the whole of what is knowable about a game: the
  two sides' totals, both scoreboards, and — the part no other site shows —
  the arithmetic behind every player's 0–100 score inside that lobby.

  It is a native <details> with no JavaScript, and deliberately has no `name`:
  several cards may be open at once, because comparing two games is the point.
*/

type Champions = Map<string, ChampionInfo>;
type Team = 100 | 200;

const TEAM_NAME: Record<Team, string> = { 100: "Blue", 200: "Red" };

const clock = (seconds: number) => {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/** Thousands separators without an Intl dependency, so server and client agree. */
const grouped = (value: number) => Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const pct = (value: number) => `${Math.round(value * 100)}%`;

/** Data Dragon keys its art by the numeric champion key; replays only know the string id. */
const championName = (champions: Champions, id: string) => champions.get(id)?.name ?? id;

function Champ({ champions, dd, id, size }: { champions: Champions; dd: StaticData; id: string; size: number }) {
  return <ChampionIcon dd={dd} id={champions.get(id)?.key ?? null} size={size} />;
}

function Chip({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "warn" }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-md px-1.5 text-[11px] font-semibold whitespace-nowrap",
        tone === "neutral" && "bg-secondary text-secondary-foreground",
        tone === "warn" && "bg-warning-light text-warning-light-foreground",
      )}
    >
      {children}
    </span>
  );
}

/** Without a gold graph, the winner's share of the gold is the whole shape of a game. */
const CLOSENESS: Record<"close" | "clear" | "stomp", string> = {
  close: "Close game",
  clear: "Clear win",
  stomp: "Stomp",
};

/* -------------------------------------------------------------------------- */
/* One side's scoreboard                                                       */
/* -------------------------------------------------------------------------- */

function Items({ dd, player, size }: { dd: StaticData; player: CrewGamePlayer; size: number }) {
  // Replays write seven slots: six items, then the trinket.
  return (
    <span className="flex items-center gap-0.5">
      {player.items.slice(0, 6).map((id, i) => (
        <ItemIcon key={i} dd={dd} id={id} size={size} />
      ))}
      <ItemIcon dd={dd} id={player.items[6] ?? 0} size={size} className="ml-1 rounded-full" />
    </span>
  );
}

function PlayerName({ player, params }: { player: CrewGamePlayer; params: CrewParams }) {
  const name = (
    <>
      {player.gameName}
      <span className="font-normal text-muted-foreground">#{player.tagLine}</span>
    </>
  );
  // Guests have no crew page to link to — they played the game, they just aren't ranked.
  if (!player.member) {
    return (
      <span className="min-w-0 truncate text-muted-foreground">
        {name} <span className="text-[10px]">(guest)</span>
      </span>
    );
  }
  return (
    <Link
      href={memberHref(params, player.member)}
      className="min-w-0 truncate rounded-md font-medium text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {name}
    </Link>
  );
}

function TeamTable({
  view,
  team,
  scores,
  champions,
  dd,
  params,
}: {
  view: GameView;
  team: Team;
  /** The same numbers the breakdown table's last column ends with. */
  scores: number[];
  champions: Champions;
  dd: StaticData;
  params: CrewParams;
}) {
  const { game } = view;
  const facts = gameFacts(game);
  const rows = game.players.map((player, i) => ({ player, i })).filter(({ player }) => player.team === team);
  const won = facts.winner === team;

  return (
    <table className="w-full text-xs">
      <caption className="mb-2 text-left text-sm font-semibold">
        <span className={won ? "text-primary-light-foreground" : "text-danger-light-foreground"}>
          {won ? "Victory" : "Defeat"}
        </span>{" "}
        <span className="font-normal text-muted-foreground tabular-nums">
          · {TEAM_NAME[team]} side · {facts.kills[team]} kills · {grouped(facts.gold[team])} gold
        </span>
      </caption>
      <thead className="text-muted-foreground">
        <tr className="text-left">
          <th scope="col" className="pb-1 font-medium">
            Player
          </th>
          <th scope="col" className="pb-1 pl-2 font-medium">
            K–D–A
          </th>
          <th scope="col" className="pb-1 pl-2 text-right font-medium">
            Score
          </th>
          <th scope="col" className="hidden pb-1 pl-2 text-right font-medium sm:table-cell">
            Damage
          </th>
          <th scope="col" className="hidden pb-1 pl-2 text-right font-medium sm:table-cell">
            Gold
          </th>
          <th scope="col" className="hidden pb-1 pl-2 text-right font-medium md:table-cell">
            CS
          </th>
          <th scope="col" className="hidden pb-1 pl-2 text-right font-medium md:table-cell">
            Vision
          </th>
          <th scope="col" className="hidden pb-1 pl-2 text-right font-medium md:table-cell">
            CC
          </th>
          <th scope="col" className="hidden pb-1 pl-2 font-medium md:table-cell">
            Items
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ player, i }) => {
          const position = toPosition(player.position);
          return (
            <tr key={i} className="border-t border-border/60">
              <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                <span className="flex items-center gap-2">
                  <Champ champions={champions} dd={dd} id={player.champion} size={28} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <PlayerName player={player} params={params} />
                    <span className="flex flex-wrap items-center gap-1">
                      {player.position && <Chip>{position ? POSITION_LABEL[position] : player.position}</Chip>}
                      {view.mvp === i && <Chip tone="warn">MVP</Chip>}
                      {view.ace === i && <Chip>ACE</Chip>}
                    </span>
                  </span>
                </span>
              </th>
              <td className="py-1.5 pl-2 whitespace-nowrap tabular-nums">
                {player.kills}–{player.deaths}–{player.assists}
              </td>
              <td className="py-1.5 pl-2 text-right font-semibold text-foreground tabular-nums">{scores[i]}</td>
              <td className="hidden py-1.5 pl-2 text-right tabular-nums sm:table-cell">{grouped(player.damage)}</td>
              <td className="hidden py-1.5 pl-2 text-right tabular-nums sm:table-cell">{grouped(player.gold)}</td>
              <td className="hidden py-1.5 pl-2 text-right tabular-nums md:table-cell">
                {player.cs}
                <span className="block text-[10px] text-muted-foreground">
                  {(player.cs / facts.minutes).toFixed(1)}/min
                </span>
              </td>
              <td className="hidden py-1.5 pl-2 text-right tabular-nums md:table-cell">{player.vision}</td>
              <td className="hidden py-1.5 pl-2 text-right tabular-nums md:table-cell">
                {Math.round(player.ccSeconds)}s
              </td>
              <td className="hidden py-1.5 pl-2 md:table-cell">
                <Items dd={dd} player={player} size={20} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* -------------------------------------------------------------------------- */
/* Why everyone scored what they scored                                        */
/* -------------------------------------------------------------------------- */

/** Full labels are spoken and shown on hover; the column heads have to fit. */
const PART_SHORT: Record<PartKey, string> = {
  win: "Won",
  kda: "KDA",
  kp: "KP",
  dpm: "Damage",
  vision: "Vision",
  gpm: "Gold",
  frontline: "Tanked",
};

/**
 * Five steps of one hue. Every part is the same kind of magnitude — a rank
 * inside this one lobby — so it gets one colour, and the tint is only a
 * second reading of the percentage already printed in the cell.
 */
const TINTS = [
  "bg-primary/[0.05]",
  "bg-primary/[0.12]",
  "bg-primary/[0.20]",
  "bg-primary/[0.30]",
  "bg-primary/[0.42]",
];

const tintFor = (value: number) => TINTS[Math.min(TINTS.length - 1, Math.max(0, Math.floor(value * TINTS.length)))];

function Breakdown({
  view,
  parts,
  scores,
  champions,
  dd,
}: {
  view: GameView;
  parts: Record<PartKey, number[]>;
  scores: number[];
  champions: Champions;
  dd: StaticData;
}) {
  // Blue first, then red, so this reads in the same order as the scoreboards.
  const rows = view.game.players
    .map((player, i) => ({ player, i }))
    .sort((a, b) => a.player.team - b.player.team || a.i - b.i);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">Where every score came from</span>
        <span className="text-[11px] text-muted-foreground">
          Each part is a rank inside this lobby — 0% is last, 100% is first — and the weights in the headings
          add up to the score on the right. Darker cells are only higher numbers.
        </span>
      </figcaption>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[34rem] text-xs">
          <caption className="sr-only">Score breakdown for every player in this game</caption>
          <thead className="text-muted-foreground">
            <tr className="text-left">
              <th scope="col" className="pb-1.5 font-medium">
                Player
              </th>
              {SCORE_PARTS.map((part) => (
                <th key={part.key} scope="col" className="px-1 pb-1.5 text-right font-medium">
                  <span aria-hidden title={part.label} className="block">
                    {PART_SHORT[part.key]}
                  </span>
                  <span className="sr-only">{part.label}</span>
                  <span className="block text-[10px] font-normal tabular-nums">
                    {Math.round(part.weight * 100)}%
                  </span>
                </th>
              ))}
              <th scope="col" className="pb-1.5 pl-2 text-right font-medium text-foreground">
                Score
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ player, i }) => (
              <tr key={i} className="border-t border-border/60">
                <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                  <span className="flex items-center gap-2">
                    <Champ champions={champions} dd={dd} id={player.champion} size={22} />
                    <span className="flex min-w-0 flex-col leading-tight">
                      <span className={cn("truncate", player.member ? "text-foreground" : "text-muted-foreground")}>
                        {player.gameName}
                      </span>
                      <span className="truncate text-[10px] text-muted-foreground">
                        {TEAM_NAME[player.team]} · {championName(champions, player.champion)}
                      </span>
                    </span>
                  </span>
                </th>
                {SCORE_PARTS.map((part) => {
                  const value = parts[part.key][i];
                  return (
                    <td
                      key={part.key}
                      className={cn("px-1 py-1.5 text-right text-foreground tabular-nums", tintFor(value))}
                    >
                      {Math.round(value * 100)}%
                    </td>
                  );
                })}
                <td className="py-1.5 pl-2 text-right font-display text-sm font-bold text-foreground tabular-nums">
                  {scores[i]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* The card                                                                    */
/* -------------------------------------------------------------------------- */

export function GameCard({
  view,
  index,
  total,
  champions,
  dd,
  crewId,
  open = false,
  params = {},
}: {
  view: GameView;
  /** Position in the crew's history, oldest first — never the replay's save time. */
  index: number;
  total: number;
  champions: Champions;
  dd: StaticData;
  crewId: string;
  open?: boolean;
  /** The tab state every link must preserve. */
  params?: CrewParams;
}) {
  const { game } = view;
  const facts = gameFacts(game);
  const breakdown = gameBreakdown(game);
  const line = gameLine(view);

  const loser: Team = facts.winner === 100 ? 200 : 100;
  const blueWon = facts.winner === 100;
  // Team sizes are counted, never assumed: this crew plays 4v4, others 5v5.
  const shape = `${facts.sizes[100]}v${facts.sizes[200]}`;
  const mvp = view.mvp >= 0 ? game.players[view.mvp] : null;

  const spoken =
    `${TEAM_NAME[facts.winner]} won ${facts.kills[facts.winner]}-${facts.kills[loser]} ` +
    `in ${clock(game.durationSeconds)}, ${shape}` +
    (mvp ? `, ${mvp.gameName} MVP on ${championName(champions, mvp.champion)}` : "") +
    `, game ${index} of ${total}.`;

  const side = (team: Team) => game.players.filter((p) => p.team === team);

  return (
    <li id={`game-${game.id}`}>
      <details
        open={open}
        className="group overflow-hidden rounded-xl bg-card-alt ring-1 ring-inset ring-border"
      >
        <summary className="relative flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-3 py-3 pr-9 pl-4 marker:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
          {/* One spoken sentence for the whole row; every visual part repeats it. */}
          <span className="sr-only">{spoken}</span>
          <span aria-hidden className={cn("absolute inset-y-0 left-0 w-px", blueWon ? "bg-primary" : "bg-danger")} />

          <span aria-hidden className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:flex-1">
            <span className="flex flex-wrap items-center gap-x-2 text-xs">
              <span
                className={cn(
                  "font-semibold",
                  blueWon ? "text-primary-light-foreground" : "text-danger-light-foreground",
                )}
              >
                {blueWon ? "Victory" : "Defeat"}
              </span>
              <span className="text-muted-foreground">· blue side ·</span>
              <span className="text-muted-foreground">
                <LocalDate timestamp={game.playedAt} />
              </span>
              <span className="text-muted-foreground tabular-nums">· {clock(game.durationSeconds)}</span>
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <Chip>
                #{index} of {total}
              </Chip>
              <Chip>{shape}</Chip>
            </span>
          </span>

          <span aria-hidden className="flex min-w-0 items-center gap-2">
            <span className="flex items-center gap-1">
              {side(100).map((p, i) => (
                <Champ key={i} champions={champions} dd={dd} id={p.champion} size={24} />
              ))}
            </span>
            <span className="font-display text-base font-bold whitespace-nowrap tabular-nums">
              <span className={blueWon ? "text-foreground" : "text-muted-foreground"}>{facts.kills[100]}</span>
              <span className="text-muted-foreground">–</span>
              <span className={blueWon ? "text-muted-foreground" : "text-foreground"}>{facts.kills[200]}</span>
            </span>
            <span className="flex items-center gap-1">
              {side(200).map((p, i) => (
                <Champ key={i} champions={champions} dd={dd} id={p.champion} size={24} />
              ))}
            </span>
          </span>

          {/* Too wide for a phone, and the spoken sentence already names the MVP. */}
          {mvp && (
            <span aria-hidden className="hidden w-32 flex-col text-xs sm:flex">
              <span className="truncate font-semibold text-foreground">MVP {mvp.gameName}</span>
              <span className="truncate text-muted-foreground tabular-nums">
                {mvp.kills}–{mvp.deaths}–{mvp.assists} on {championName(champions, mvp.champion)}
              </span>
            </span>
          )}

          <ChevronDown
            aria-hidden
            className="absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground transition-transform group-open:rotate-180"
          />
        </summary>

        <div className="flex flex-col gap-5 border-t border-border bg-card p-4">
          {(line.carry || line.culprit) && (
            <div className="flex flex-col gap-1 text-sm">
              {line.carry && (
                <p className="text-foreground">
                  <span className="font-semibold">{line.carry.player.gameName}</span> carried on{" "}
                  {championName(champions, line.carry.player.champion)}: {pct(line.carry.damageShare)} of the
                  team&apos;s damage, {pct(line.carry.goldShare)} of its gold, score {line.carry.score}.
                </p>
              )}
              {line.culprit && (
                <p className="text-muted-foreground">
                  <span className="font-semibold text-foreground">{line.culprit.player.gameName}</span> died{" "}
                  {line.culprit.player.deaths} times on{" "}
                  {championName(champions, line.culprit.player.champion)} — {pct(line.culprit.deathShare)} of
                  their team&apos;s deaths.
                </p>
              )}
            </div>
          )}

          <figure className="flex flex-col gap-3">
            <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span className="text-xs font-medium text-muted-foreground">Team totals</span>
              <LegendDot className="bg-primary" label={`${TEAM_NAME[facts.winner]} won`} />
              <LegendDot className="bg-danger" label={`${TEAM_NAME[loser]} lost`} />
              <Chip>
                {CLOSENESS[facts.closeness]} · {pct(facts.goldShare)} of the gold
              </Chip>
            </figcaption>
            <div className="grid gap-4 sm:grid-cols-2">
              <SplitBar
                left={facts.kills[facts.winner]}
                right={facts.kills[loser]}
                leftLabel={`${TEAM_NAME[facts.winner]} kills`}
                rightLabel={`${TEAM_NAME[loser]} kills`}
              />
              <SplitBar
                left={facts.gold[facts.winner]}
                right={facts.gold[loser]}
                leftLabel={`${TEAM_NAME[facts.winner]} gold`}
                rightLabel={`${TEAM_NAME[loser]} gold`}
              />
            </div>
          </figure>

          <div className="grid gap-3 lg:grid-cols-2">
            <TeamTable view={view} team={100} scores={breakdown.scores} champions={champions} dd={dd} params={params} />
            <TeamTable view={view} team={200} scores={breakdown.scores} champions={champions} dd={dd} params={params} />
          </div>

          <Breakdown view={view} parts={breakdown.parts} scores={breakdown.scores} champions={champions} dd={dd} />

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
            <span className="font-mono">{game.id}</span>
            {game.riotGameId !== undefined && <span className="tabular-nums">Riot game {game.riotGameId}</span>}
            <span>
              added <LocalDate timestamp={game.addedAt} />
            </span>
            {/* Out of the summary on purpose: a nested button fights the toggle,
                and a delete this deliberate is harder to hit by accident. */}
            <span className="ml-auto">
              <RemoveButton crewId={crewId} target={game.id} kind="game" label="Remove this game" />
            </span>
          </div>
        </div>
      </details>
    </li>
  );
}
