import Image from "next/image";
import { cn } from "@/lib/utils";

/*
  Small chart primitives. Values are always printed as text next to the
  marks, so nothing is conveyed by colour or tooltip alone.
*/

export interface ColumnDatum {
  key: string;
  label: string;
  games: number;
  winRate: number | null;
  /** The one column the story is about. */
  emphasis?: "bad" | "good";
}

/** Win-rate columns on a 0–100% scale with a solid overall-rate reference line. */
export function WinRateColumns({
  data,
  overall,
  caption,
}: {
  data: ColumnDatum[];
  overall: number;
  caption: string;
}) {
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="flex flex-col gap-1 text-xs text-muted-foreground">
        <span className="font-medium">{caption}</span>
        <span className="flex items-center gap-1.5 text-[11px]">
          <span aria-hidden className="inline-block h-px w-4 bg-muted-foreground" />
          Your overall win rate ({Math.round(overall * 100)}%)
        </span>
      </figcaption>
      <div className="relative mt-4 grid h-32 grid-flow-col items-end gap-2 border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 border-t border-muted-foreground/60"
          style={{ bottom: `${overall * 100}%` }}
        />
        {data.map((d) => {
          // Under three games the rate is mostly noise: keep it, but quietly.
          const small = d.games < 3;
          return (
            <div key={d.key} className="relative flex h-full flex-col items-center justify-end">
              {d.winRate !== null && (
                <>
                  <span
                    className={cn(
                      "mb-1 text-xs font-semibold tabular-nums",
                      small ? "text-muted-foreground" : "text-foreground",
                    )}
                  >
                    {Math.round(d.winRate * 100)}%
                  </span>
                  <span
                    title={`${d.label}: ${Math.round(d.winRate * 100)}% over ${d.games} game${d.games === 1 ? "" : "s"}`}
                    className={cn(
                      "w-6 rounded-t-[4px]",
                      d.emphasis === "bad"
                        ? "bg-danger"
                        : d.emphasis === "good"
                          ? "bg-primary"
                          : "bg-muted-foreground/45",
                      small && "opacity-40",
                    )}
                    style={{ height: `${Math.max(d.winRate * 100, 1.5)}%` }}
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="grid grid-flow-col gap-2">
        {data.map((d) => (
          <div key={d.key} className="flex flex-col items-center text-center">
            <span className="text-[11px] leading-tight text-foreground">{d.label}</span>
            <span className="text-[10px] text-muted-foreground">
              {d.games} game{d.games === 1 ? "" : "s"}
            </span>
          </div>
        ))}
      </div>
    </figure>
  );
}

/**
 * A bar growing left (worse) or right (better) from a neutral midline.
 * `score` is in "meaningful difference" units; ±2 fills the half-width.
 */
export function DivergingBar({ score, className }: { score: number; className?: string }) {
  const width = Math.min(Math.abs(score), 2) / 2;
  const better = score >= 0;
  return (
    <div aria-hidden className={cn("relative h-2 w-full", className)}>
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-muted-foreground/40" />
      <span
        className={cn(
          "absolute inset-y-0",
          better ? "left-1/2 rounded-r-[4px] bg-primary" : "right-1/2 rounded-l-[4px] bg-danger",
        )}
        style={{ width: `${width * 50}%` }}
      />
    </div>
  );
}

/** Summoner's Rift minimap with an overlay layer positioned in percent. */
export function Minimap({
  src,
  label,
  children,
  className,
}: {
  src: string;
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div role="img" aria-label={label} className={cn("relative aspect-square w-full overflow-hidden rounded-xl", className)}>
      <Image src={src} alt="" fill unoptimized loading="eager" sizes="512px" className="object-cover" />
      {/* Darken the art so the data marks read first. */}
      <div aria-hidden className="absolute inset-0 bg-black/45" />
      <div className="absolute inset-0">{children}</div>
    </div>
  );
}

export interface SwingLine {
  id: string;
  /** `bad`/`good` lines are the story (throws, comebacks); the rest is context. */
  tone: "bad" | "good" | "neutral";
  label: string;
  points: { minute: number; diff: number }[];
}

const STROKE: Record<SwingLine["tone"], { color: string; opacity: number }> = {
  neutral: { color: "hsl(var(--muted-foreground))", opacity: 0.35 },
  good: { color: "hsl(var(--primary))", opacity: 1 },
  bad: { color: "hsl(var(--danger))", opacity: 1 },
};

const goldTick = (value: number) =>
  value === 0 ? "0" : `${value > 0 ? "+" : "−"}${Math.abs(value) / 1000}k`;

/** Team gold lead over time, one line per game, on a single shared axis. */
export function GoldSwingChart({ lines, caption }: { lines: SwingLine[]; caption: string }) {
  const lastMinute = Math.max(20, ...lines.flatMap((l) => l.points.map((p) => p.minute)));
  const maxMinute = Math.min(45, Math.ceil(lastMinute / 5) * 5);
  const peak = Math.max(
    4_000,
    ...lines.flatMap((l) => l.points.filter((p) => p.minute <= maxMinute).map((p) => Math.abs(p.diff))),
  );
  const yMax = Math.ceil(peak / 2_000) * 2_000;
  const ticks = [yMax, yMax / 2, 0, -yMax / 2, -yMax];
  const minuteTicks = [0, 10, 20, 30, 40].filter((t) => t <= maxMinute);

  const x = (minute: number) => (minute / maxMinute) * 100;
  const y = (diff: number) => 50 - (diff / yMax) * 50;
  const order = { neutral: 0, good: 1, bad: 2 } as const;
  const drawn = [...lines].sort((a, b) => order[a.tone] - order[b.tone]);

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-xs font-medium text-muted-foreground">{caption}</figcaption>
      <div className="grid grid-cols-[2.5rem_1fr] gap-x-2">
        <div className="relative h-56" aria-hidden>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2 text-[10px] text-muted-foreground tabular-nums"
              style={{ top: `${y(t)}%` }}
            >
              {goldTick(t)}
            </span>
          ))}
        </div>
        <div className="relative h-56 overflow-hidden">
          {ticks.map((t) => (
            <span
              key={t}
              aria-hidden
              className={cn("absolute inset-x-0 h-px", t === 0 ? "bg-muted-foreground/60" : "bg-border")}
              style={{ top: `${y(t)}%` }}
            />
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full"
            role="img"
            aria-label={`Team gold lead over time in ${lines.length} games`}
          >
            {drawn.map((line) => (
              <polyline
                key={line.id}
                points={line.points.map((p) => `${x(p.minute).toFixed(2)},${y(p.diff).toFixed(2)}`).join(" ")}
                fill="none"
                stroke={STROKE[line.tone].color}
                strokeOpacity={STROKE[line.tone].opacity}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              >
                <title>{line.label}</title>
              </polyline>
            ))}
          </svg>
        </div>
        <span aria-hidden />
        <div className="relative mt-1 h-4" aria-hidden>
          {minuteTicks.map((t) => (
            <span
              key={t}
              className="absolute -translate-x-1/2 text-[10px] text-muted-foreground tabular-nums"
              style={{ left: `${x(t)}%` }}
            >
              {t}m
            </span>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">Above the middle line: your team ahead in gold.</p>
    </figure>
  );
}

export function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span aria-hidden className={cn("inline-block size-2.5 rounded-full", className)} />
      {label}
    </span>
  );
}

/** Whole numbers stay whole; fractions get one decimal. */
const figure = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

/**
 * One bar cut into two segments by value — ours against theirs, won against
 * lost. Both raw numbers are printed at the ends, so the two hues only repeat
 * what the labels already say.
 */
export function SplitBar({
  left,
  right,
  leftLabel,
  rightLabel,
  className,
}: {
  left: number;
  right: number;
  leftLabel?: string;
  rightLabel?: string;
  className?: string;
}) {
  const a = Math.max(0, left);
  const b = Math.max(0, right);
  const total = a + b;
  const share = total > 0 ? a / total : 0;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-semibold text-foreground tabular-nums">
          {figure(left)}
          {leftLabel && <span className="ml-1 font-normal text-muted-foreground">{leftLabel}</span>}
        </span>
        <span className="font-semibold text-foreground tabular-nums">
          {rightLabel && <span className="mr-1 font-normal text-muted-foreground">{rightLabel}</span>}
          {figure(right)}
        </span>
      </div>
      {/* The 2px gap is the card showing through, so the split still reads
          when one side is a sliver. */}
      <div aria-hidden className="flex h-2 w-full gap-[2px]">
        {total > 0 ? (
          <>
            <span className="rounded-l-[4px] bg-primary" style={{ width: `${share * 100}%` }} />
            <span className="rounded-r-[4px] bg-danger" style={{ width: `${(1 - share) * 100}%` }} />
          </>
        ) : (
          <span className="w-full rounded-[4px] bg-secondary" />
        )}
      </div>
    </div>
  );
}

/**
 * One value on a fixed track. A single magnitude gets a single hue; the
 * number itself is printed, so the fill is only a second reading of it.
 */
export function Meter({
  value,
  max = 100,
  label,
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  className?: string;
}) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {label && <span className="shrink-0 text-xs text-muted-foreground">{label}</span>}
      <span aria-hidden className="h-2 min-w-8 flex-1 rounded-full bg-secondary">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${share * 100}%` }} />
      </span>
      <span className="shrink-0 text-xs font-semibold text-foreground tabular-nums">{figure(value)}</span>
    </div>
  );
}
