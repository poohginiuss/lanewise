import Link from "next/link";
import { LegendDot } from "@/components/lol/charts";
import { GameImage } from "@/components/lol/game-image";
import { gameHref, type CrewParams } from "@/lib/crews/href";
import { cn } from "@/lib/utils";

/*
  Marks for the crew tab. Every game score sits on the same fixed 0–100 scale,
  where 50 is the middle of the lobby, so a strip in the leaderboard and a dot
  plot on a member's page can be read against each other without arithmetic.
  Colour always follows the result — primary won, danger lost — never the rank,
  and every value drawn is also printed as text.
*/

const SCALE_TICKS = [0, 25, 50, 75, 100];
/** Below this many games a middle-half band is just two dots with a gap. */
const MIN_DOTS_FOR_BAND = 4;
/** Below this many games a connecting line invents a trend that isn't there. */
const MIN_POINTS_FOR_LINE = 5;
/** From here on the raw line is a scribble, so a trailing mean goes over it. */
const DENSE_POINTS = 40;
const MEAN_WINDOW = 5;
/** Dots sit on the track edge, so the track is inset by half a large dot. */
const EDGE_INSET = "px-[6px]";

/**
 * A link to one game. Pass the tab's current params and the rest of the state
 * (the sort, the open member) survives the click; without them the link still
 * works, it just resets the tab to its defaults.
 */
const toGame = (gameId: string, params?: CrewParams) =>
  params ? gameHref(params, gameId) : `?game=${encodeURIComponent(gameId)}#game-${gameId}`;

/* -------------------------------------------------------------------------- */
/* The shared 0–100 scale                                                      */
/* -------------------------------------------------------------------------- */

/**
 * The scale behind every `ScoreStrip`, drawn once above or below a column of
 * them rather than repeated on every row.
 */
export function ScoreAxis({ className }: { className?: string }) {
  return (
    <div className={cn(EDGE_INSET, className)}>
      <div className="relative h-7">
        {SCALE_TICKS.map((tick) => (
          <span
            key={tick}
            aria-hidden
            className={cn("absolute top-0 h-1.5 w-px", tick === 50 ? "bg-muted-foreground/60" : "bg-border")}
            style={{ left: `${tick}%` }}
          />
        ))}
        {SCALE_TICKS.map((tick) => (
          <span
            key={tick}
            className={cn(
              "absolute top-2 text-[10px] leading-none text-muted-foreground tabular-nums",
              tick === 0 ? "translate-x-0" : tick === 100 ? "-translate-x-full" : "-translate-x-1/2",
            )}
            style={{ left: `${tick}%` }}
          >
            {tick}
          </span>
        ))}
        {/* On its own line: at 390px the words would sit on top of 25 and 75. */}
        <span className="absolute top-[1.15rem] left-1/2 -translate-x-1/2 text-[10px] leading-none whitespace-nowrap text-muted-foreground">
          lobby average
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* One member's games as dots                                                  */
/* -------------------------------------------------------------------------- */

/** Linear-interpolated quantile of an already-sorted list. */
function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export interface ScoreDot {
  score: number;
  win: boolean;
  gameId: string;
  /** The member's own game number, used in the spoken title. */
  index: number;
  title: string;
}

/**
 * Every game a member played, one dot each, on the shared 0–100 scale with a
 * caret at their crew score. One mark is one game: nothing is averaged away
 * except the explicitly labelled middle half.
 */
export function ScoreStrip({
  dots,
  score,
  params,
  className,
}: {
  dots: ScoreDot[];
  score: number | null;
  /** The tab's current query state, so a dot keeps the sort and open member. */
  params?: CrewParams;
  className?: string;
}) {
  const sorted = dots.map((d) => d.score).sort((a, b) => a - b);
  const low = sorted[0] ?? 0;
  const high = sorted[sorted.length - 1] ?? 0;
  // Crowded strips need smaller, quieter dots or they merge into one blob.
  const size = dots.length <= 20 ? 8 : dots.length <= 60 ? 6 : 5;
  const faded = dots.length > 60;
  const band =
    dots.length >= MIN_DOTS_FOR_BAND
      ? { from: quantile(sorted, 0.25), to: quantile(sorted, 0.75) }
      : null;

  return (
    <div className={cn(EDGE_INSET, className)}>
      <div className="relative h-4">
        {band && (
          <span
            aria-hidden
            className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-secondary"
            style={{ left: `${band.from}%`, width: `${Math.max(band.to - band.from, 0.6)}%` }}
          />
        )}
        {dots.length > 1 && (
          <span
            aria-hidden
            className="absolute top-1/2 h-px -translate-y-1/2 bg-muted-foreground/45"
            style={{ left: `${low}%`, width: `${high - low}%` }}
          />
        )}
        {dots.map((dot) => (
          <Link
            key={`${dot.gameId}-${dot.index}`}
            href={toGame(dot.gameId, params)}
            title={dot.title}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: `${dot.score}%` }}
          >
            <span className="sr-only">{dot.title}</span>
            <span
              aria-hidden
              className={cn(
                "block rounded-full ring-2 ring-card",
                dot.win ? "bg-primary" : "bg-danger",
                faded && "opacity-[0.55]",
              )}
              style={{ width: size, height: size }}
            />
          </Link>
        ))}
      </div>
      <div className="relative h-1.5">
        {score !== null && (
          <>
            <span
              aria-hidden
              className="absolute top-0 h-0 w-0 -translate-x-1/2 border-x-[4px] border-b-[5px] border-x-transparent border-b-foreground"
              style={{ left: `${score}%` }}
            />
            <span className="sr-only">Crew score {Math.round(score)} out of 100</span>
          </>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* One member's games in the order they were played                            */
/* -------------------------------------------------------------------------- */

const INK = {
  primary: "hsl(var(--primary))",
  danger: "hsl(var(--danger))",
  warning: "hsl(var(--warning))",
  muted: "hsl(var(--muted-foreground))",
  border: "hsl(var(--border))",
  card: "hsl(var(--card))",
};

const PAD = { left: 26, right: 16, top: 16, bottom: 20 };
const PLOT_H = 168;
const DOT_R = 4.5;

export interface ScorePoint {
  /** The member's own game number: 1 is their first game with the crew. */
  ownIndex: number;
  score: number;
  win: boolean;
  mvp: boolean;
  gameId: string;
  title: string;
  /** Set by the caller on the few points worth naming on the chart itself. */
  label?: string;
}

/**
 * Game scores in the order they were played. The y axis is pinned to 0–100 so
 * any two members' charts are comparable, and x counts games, never the
 * replay's save time. Points are joined only once there are enough of them for
 * the joining to mean anything, and the line is always the real numbers or a
 * stated trailing mean — never a fitted trend.
 */
export function ScoreDotPlot({
  points,
  params,
  className,
}: {
  points: ScorePoint[];
  /** The tab's current query state, so a point keeps the rest of it. */
  params?: CrewParams;
  className?: string;
}) {
  if (!points.length) return null;

  const ordered = [...points].sort((a, b) => a.ownIndex - b.ownIndex);
  const lastIndex = Math.max(1, ...ordered.map((p) => p.ownIndex));
  const step = ordered.length <= 12 ? 32 : ordered.length <= DENSE_POINTS ? 18 : 10;
  const innerW = Math.max(220, (lastIndex - 1) * step);
  const width = PAD.left + innerW + PAD.right;
  const height = PAD.top + PLOT_H + PAD.bottom;

  const x = (index: number) =>
    PAD.left + (lastIndex > 1 ? ((index - 1) / (lastIndex - 1)) * innerW : innerW / 2);
  const y = (score: number) => PAD.top + (1 - Math.min(100, Math.max(0, score)) / 100) * PLOT_H;

  const dense = ordered.length >= DENSE_POINTS;
  const joined = ordered.length >= MIN_POINTS_FOR_LINE;
  const raw = ordered.map((p) => `${x(p.ownIndex).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  // A stated mean of the last five games, not a curve fitted through them.
  const trailing = dense
    ? ordered
        .map((p, i) => {
          if (i + 1 < MEAN_WINDOW) return null;
          const window = ordered.slice(i + 1 - MEAN_WINDOW, i + 1);
          const mean = window.reduce((sum, q) => sum + q.score, 0) / MEAN_WINDOW;
          return `${x(p.ownIndex).toFixed(1)},${y(mean).toFixed(1)}`;
        })
        .filter((point): point is string => point !== null)
        .join(" ")
    : "";

  const xTicks = [1, ...Array.from({ length: Math.floor(lastIndex / 5) }, (_, i) => (i + 1) * 5)].filter(
    (tick, i, all) => tick <= lastIndex && all.indexOf(tick) === i,
  );

  return (
    <figure className={cn("flex flex-col gap-2", className)}>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>One dot per game, in the order they were played.</span>
        <LegendDot className="bg-primary" label="Won" />
        <LegendDot className="bg-card ring-1 ring-danger" label="Lost" />
        <LegendDot className="bg-card ring-1 ring-warning" label="MVP" />
        {dense && (
          <>
            <LegendDot className="bg-muted-foreground/35" label="Each game" />
            <LegendDot className="bg-primary" label={`${MEAN_WINDOW}-game average`} />
          </>
        )}
      </figcaption>
      <div className="relative overflow-x-auto">
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block">
          {SCALE_TICKS.map((tick) => (
            <text
              key={tick}
              x={PAD.left - 6}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize={9}
              fill={INK.muted}
              aria-hidden
            >
              {tick}
            </text>
          ))}
          {[25, 75].map((tick) => (
            <line
              key={tick}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke={INK.border}
              strokeWidth={1}
              aria-hidden
            />
          ))}
          <line
            x1={PAD.left}
            x2={width - PAD.right}
            y1={y(50)}
            y2={y(50)}
            stroke={INK.muted}
            strokeOpacity={0.6}
            strokeWidth={1}
            aria-hidden
          />
          <text x={width - PAD.right} y={y(50) - 5} textAnchor="end" fontSize={9} fill={INK.muted} aria-hidden>
            lobby average
          </text>
          {xTicks.map((tick) => (
            <text
              key={tick}
              x={x(tick)}
              y={PAD.top + PLOT_H + 14}
              textAnchor="middle"
              fontSize={9}
              fill={INK.muted}
              aria-hidden
            >
              {tick}
            </text>
          ))}
          {joined && (
            <polyline
              points={raw}
              fill="none"
              stroke={dense ? INK.muted : INK.primary}
              strokeOpacity={dense ? 0.35 : 1}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              aria-hidden
            />
          )}
          {trailing && (
            <polyline
              points={trailing}
              fill="none"
              stroke={INK.primary}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              aria-hidden
            />
          )}
          {ordered.map((p) => (
            <a key={`${p.gameId}-${p.ownIndex}`} href={toGame(p.gameId, params)}>
              <title>{p.title}</title>
              {p.mvp && (
                <circle
                  cx={x(p.ownIndex)}
                  cy={y(p.score)}
                  r={DOT_R + 2.5}
                  fill="none"
                  stroke={INK.warning}
                  strokeWidth={1.25}
                />
              )}
              {/* Shape carries the result as well as colour: a win is solid. */}
              <circle
                cx={x(p.ownIndex)}
                cy={y(p.score)}
                r={DOT_R}
                fill={p.win ? INK.primary : INK.card}
                stroke={p.win ? INK.primary : INK.danger}
                strokeWidth={2}
              />
            </a>
          ))}
          {ordered
            .filter((p) => p.label)
            .map((p) => {
              const px = x(p.ownIndex);
              const anchor = px - PAD.left < 40 ? "start" : width - PAD.right - px < 40 ? "end" : "middle";
              // Near the ceiling the label would fall outside the plot.
              const above = p.score <= 88;
              return (
                <text
                  key={`label-${p.gameId}-${p.ownIndex}`}
                  x={anchor === "start" ? px - DOT_R : anchor === "end" ? px + DOT_R : px}
                  y={above ? y(p.score) - DOT_R - 5 : y(p.score) + DOT_R + 11}
                  textAnchor={anchor}
                  fontSize={10}
                  fill={INK.muted}
                  aria-hidden
                >
                  {p.label}
                </text>
              );
            })}
        </svg>
      </div>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* What a score was made of                                                    */
/* -------------------------------------------------------------------------- */

export interface ScorePart {
  key: string;
  label: string;
  /** Share of the crew score this part is worth, 0–1. */
  weight: number;
  /** Where the player landed on this part, 0–100. */
  value: number;
}

/**
 * The parts of a score, always in the order the scoring itself lists them, so
 * two players' breakdowns line up row for row. One hue, because these are
 * seven readings of the same magnitude, not seven competing series.
 */
export function PartBars({
  parts,
  caption,
  className,
}: {
  parts: ScorePart[];
  caption?: string;
  className?: string;
}) {
  return (
    <figure className={cn("flex flex-col gap-2", className)}>
      {caption && <figcaption className="text-xs font-medium text-muted-foreground">{caption}</figcaption>}
      <ul className="flex flex-col gap-2.5">
        {parts.map((part) => {
          const value = Math.min(100, Math.max(0, part.value));
          // Past ~80 the number would hang off the end, so it moves inside.
          const flipped = value > 80;
          return (
            <li key={part.key} className="flex flex-col gap-1">
              <span className="flex items-baseline justify-between gap-2 text-xs">
                <span className="min-w-0 text-muted-foreground">{part.label}</span>
                <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                  {Math.round(part.weight * 100)}% of the score
                </span>
              </span>
              <span className="relative block h-4 w-full rounded-md bg-secondary">
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 rounded-md bg-primary"
                  style={{ width: `${value}%` }}
                />
                <span
                  aria-hidden
                  title="Lobby average"
                  className="absolute inset-y-0 left-1/2 w-px bg-muted-foreground/50"
                />
                <span
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 text-[11px] font-semibold text-foreground tabular-nums",
                    flipped ? "-translate-x-full pr-1.5" : "pl-1.5",
                  )}
                  style={{ left: `${value}%` }}
                >
                  {Math.round(part.value)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="text-[11px] text-muted-foreground">
        0–100 against everyone else in the lobby; the tick at 50 is the lobby average.
      </p>
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* Records between two sets of things                                          */
/* -------------------------------------------------------------------------- */

export interface GridHead {
  key: string;
  label: string;
  /** Art for the row or column, when there is any (a champion, a member). */
  icon?: string;
  /** Spoken name, for when the printed label is shortened to fit. */
  srLabel?: string;
}

export interface GridCell {
  games: number;
  wins: number;
}

/** Bands of win rate, coarse on purpose: nobody reads a smooth ramp. */
const BANDS = [
  { className: "bg-danger/35", label: "25% or less" },
  { className: "bg-danger/18", label: "26–45%" },
  { className: "bg-card-alt", label: "46–54%" },
  { className: "bg-primary/18", label: "55–75%" },
  { className: "bg-primary/35", label: "over 75%" },
];

function bandFor(cell: GridCell): string {
  const rate = cell.wins / cell.games;
  if (rate <= 0.25) return BANDS[0].className;
  if (rate <= 0.45) return BANDS[1].className;
  if (rate < 0.55) return BANDS[2].className;
  if (rate <= 0.75) return BANDS[3].className;
  return BANDS[4].className;
}

function HeadLabel({ head, stacked }: { head: GridHead; stacked?: boolean }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5", stacked && "flex-col gap-1")}>
      {head.icon !== undefined && <GameImage src={head.icon} alt="" size={22} title={head.label} />}
      <span aria-hidden={head.srLabel ? true : undefined} className="min-w-0 truncate text-[11px] leading-tight">
        {head.label}
      </span>
      {head.srLabel && <span className="sr-only">{head.srLabel}</span>}
    </span>
  );
}

/**
 * Records between two sets — members against members, members against
 * champions. Every cell prints its own W–L and the tint is a second, coarser
 * reading of the same number; cells too small to mean anything stay untinted
 * so they can't be mistaken for a result.
 */
export function TintGrid({
  headers,
  rows,
  caption,
  legend,
  className,
}: {
  headers: GridHead[];
  rows: { key: string; label: string; icon?: string; srLabel?: string; cells: (GridCell | null)[] }[];
  caption: string;
  legend: string;
  className?: string;
}) {
  return (
    <figure className={cn("flex flex-col gap-3", className)}>
      <figcaption className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground">{caption}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
          <span>{legend}</span>
          {BANDS.map((band) => (
            <span key={band.label} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className={cn("inline-block size-3 rounded-sm ring-1 ring-inset ring-border", band.className)}
              />
              {band.label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="inline-block size-3 rounded-sm ring-1 ring-inset ring-border" />
            under 3 games
          </span>
        </span>
      </figcaption>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[44rem] border-separate border-spacing-0.5 text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <td />
              {headers.map((head) => (
                <th key={head.key} scope="col" className="px-1 pb-1 align-bottom font-medium text-muted-foreground">
                  <HeadLabel head={head} stacked />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className="w-36 py-1 pr-2 text-left font-medium text-foreground">
                  <HeadLabel head={row} />
                </th>
                {row.cells.map((cell, i) => {
                  const key = headers[i]?.key ?? String(i);
                  // A null cell is the diagonal: a member against themselves.
                  if (!cell) return <td key={key} className="rounded-md bg-card-alt" />;
                  const thin = cell.games < 3;
                  return (
                    <td
                      key={key}
                      className={cn(
                        "rounded-md px-1 py-1.5 text-center tabular-nums",
                        thin ? "text-muted-foreground" : cn("text-foreground", bandFor(cell)),
                      )}
                    >
                      {cell.wins}–{cell.games - cell.wins}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
