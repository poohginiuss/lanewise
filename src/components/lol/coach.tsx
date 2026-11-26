import { ArrowDownRight, ArrowUpRight, Brain, CircleCheck, Minus, Target, TrendingUp } from "lucide-react";
import { formatDiff, formatMetric, leverAdvice, strengthLine } from "@/lib/analysis/advice";
import type { DeathReport } from "@/lib/analysis/deaths";
import type { LaneReport, PlanGoal, Trend, TrendRow } from "@/lib/analysis/lane";
import { POSITION_LABEL } from "@/lib/lol/model";
import { cn } from "@/lib/utils";
import { DivergingBar } from "./charts";
import { EmptyNote, Panel } from "./states";

/* -------------------------------------------------------------------------- */
/* Levers + training plan                                                      */
/* -------------------------------------------------------------------------- */

/** Last comparisons as dots, newest on the right, with a target to reach. */
function PlanDots({ goal }: { goal: PlanGoal }) {
  const ordered = [...goal.results].reverse();
  return (
    <div className="flex flex-col gap-1.5 rounded-xl bg-card-alt p-3 ring-1 ring-inset ring-border">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold text-foreground">
          <Target className="size-3.5 text-primary-light-foreground" aria-hidden />
          Next 10 games: win this {goal.target} times
        </span>
        <span className="text-muted-foreground tabular-nums">
          now {goal.hits}/{goal.results.length}
        </span>
      </div>
      <ol className="flex gap-1" aria-label={`Last ${goal.results.length} games, oldest first`}>
        {ordered.map((won, i) => (
          <li
            key={i}
            className={cn("h-2 flex-1 rounded-full", won ? "bg-primary" : "bg-danger/70")}
          >
            <span className="sr-only">{won ? "won" : "lost"}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Levers({
  lane,
  plan,
  earlyDeathZone,
}: {
  lane: LaneReport;
  plan: PlanGoal[];
  earlyDeathZone?: DeathReport["earlyZones"][number]["zone"];
}) {
  if (lane.games.length < 5) {
    return (
      <EmptyNote title="Not enough lane games yet">
        The coach needs at least 5 recent Summoner&apos;s Rift games where Riot assigned you a role
        and a lane opponent. Found {lane.games.length}.
      </EmptyNote>
    );
  }

  const context = { mainPosition: lane.mainPosition, earlyDeathZone };
  return (
    <section aria-labelledby="levers-title" className="flex flex-col gap-4">
      <div>
        <h2 id="levers-title" className="font-display text-xl font-bold text-foreground">
          {lane.levers.length
            ? `Your ${lane.levers.length === 1 ? "biggest lever" : `${lane.levers.length} biggest levers`}`
            : "No clear weak spot"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Measured against your direct lane opponent in {lane.games.length} games
          {lane.mainPosition && ` (mostly ${POSITION_LABEL[lane.mainPosition]})`}. Opponents are
          matched to your MMR, so gaps here are gaps at your level.
        </p>
      </div>

      {lane.levers.length ? (
        <ol className="grid gap-4 lg:grid-cols-3">
          {lane.levers.map((m, i) => {
            const advice = leverAdvice(m, context);
            const goal = plan.find((g) => g.key === m.key);
            return (
              <li key={m.key} className="flex flex-col gap-3 rounded-2xl bg-card p-5 ring-1 ring-inset ring-border">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-danger-light text-sm font-bold text-danger-light-foreground">
                    {i + 1}
                  </span>
                  <h3 className="font-display text-base font-bold text-foreground">{advice.title}</h3>
                </div>
                <p className="text-sm text-muted-foreground">{advice.body}</p>
                <div className="flex flex-col gap-1.5 rounded-xl bg-card-alt p-3 ring-1 ring-inset ring-border">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{m.label}</span>
                    <span className="font-semibold text-danger-light-foreground">{formatDiff(m)}</span>
                  </div>
                  <DivergingBar score={m.score} />
                  <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>You {formatMetric(m.key, m.you, m.format)}</span>
                    <span>Opponents {formatMetric(m.key, m.opponent, m.format)}</span>
                  </div>
                </div>
                <p className="flex gap-2 text-sm text-foreground">
                  <Brain className="mt-0.5 size-4 shrink-0 text-primary-light-foreground" aria-hidden />
                  <span>{advice.drill}</span>
                </p>
                {goal && goal.results.length >= 5 && (
                  <div className="mt-auto">
                    <PlanDots goal={goal} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyNote title="You match or beat your lane opponents across the board">
          None of the tracked stats fall meaningfully behind the players you faced. Keep an eye on
          the table below for small gaps.
        </EmptyNote>
      )}

      {lane.strengths.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl bg-card p-5 ring-1 ring-inset ring-border">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <TrendingUp className="size-4 text-primary-light-foreground" aria-hidden />
            What you already do better than your opponents
          </h3>
          <ul className="flex flex-col gap-1.5">
            {lane.strengths.map((m) => (
              <li key={m.key} className="flex gap-2 text-sm text-muted-foreground">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary-light-foreground" aria-hidden />
                {strengthLine(m)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Trend                                                                       */
/* -------------------------------------------------------------------------- */

function trendValue(row: TrendRow, value: number): string {
  if (row.format === "percent") return `${Math.round(value * 100)}%`;
  const sign = value > 0 ? "+" : value < 0 ? "−" : "±";
  const abs = Math.abs(value);
  return `${sign}${row.format === "decimal" ? abs.toFixed(row.key === "vision" ? 2 : 1) : Math.round(abs)}`;
}

export function TrendPanel({ trend }: { trend: Trend | null }) {
  if (!trend) return null;
  return (
    <Panel
      id="trend"
      title="Are you improving?"
      description={`Your last ${trend.recentGames} lane games against the ${trend.earlierGames} before them. Stats are your gap to the lane opponent.`}
    >
      <ul className="flex flex-col divide-y divide-border/60">
        {trend.rows.map((row) => {
          const delta = row.recent - row.earlier;
          const threshold = row.format === "percent" ? 0.05 : row.format === "decimal" ? 0.15 : 3;
          const better = row.higherIsBetter ? delta > threshold : delta < -threshold;
          const worse = row.higherIsBetter ? delta < -threshold : delta > threshold;
          const Icon = better ? ArrowUpRight : worse ? ArrowDownRight : Minus;
          return (
            <li key={row.key} className="grid grid-cols-[1fr_auto_auto_1.5rem] items-center gap-3 py-2 text-sm">
              <span className="text-foreground">{row.label}</span>
              <span className="text-muted-foreground tabular-nums">{trendValue(row, row.earlier)}</span>
              <span className="font-semibold text-foreground tabular-nums">{trendValue(row, row.recent)}</span>
              <Icon
                aria-label={better ? "better" : worse ? "worse" : "about the same"}
                className={cn(
                  "size-4",
                  better ? "text-primary-light-foreground" : worse ? "text-danger-light-foreground" : "text-muted-foreground",
                )}
              />
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Earlier → recent. Arrows only show clear changes.</p>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Lane benchmark table                                                        */
/* -------------------------------------------------------------------------- */

export function LaneTable({ lane }: { lane: LaneReport }) {
  if (!lane.metrics.length) return null;
  return (
    <Panel
      id="lane-table"
      title="You vs your lane opponents"
      description={`Averages per game. Timeline stats (gold, XP, early deaths) use the ${lane.timelineGames} most recent games.`}
    >
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[34rem] text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="text-left">
              <th scope="col" className="pb-2 font-medium">Stat</th>
              <th scope="col" className="pb-2 text-right font-medium">You</th>
              <th scope="col" className="pb-2 text-right font-medium">Opponent</th>
              <th scope="col" className="w-32 pb-2 pl-4 font-medium">
                <span className="sr-only">Comparison</span>
              </th>
              <th scope="col" className="pb-2 text-right font-medium">Behind in</th>
            </tr>
          </thead>
          <tbody>
            {lane.metrics.map((m) => (
              <tr key={m.key} className="border-t border-border/60">
                <th scope="row" className="py-2 pr-3 text-left font-normal text-foreground">{m.label}</th>
                <td className="py-2 text-right font-semibold text-foreground tabular-nums">
                  {formatMetric(m.key, m.you, m.format)}
                </td>
                <td className="py-2 text-right text-muted-foreground tabular-nums">
                  {formatMetric(m.key, m.opponent, m.format)}
                </td>
                <td className="py-2 pl-4">
                  <DivergingBar score={m.score} />
                </td>
                <td className="py-2 text-right text-muted-foreground tabular-nums">
                  {m.behind}/{m.games}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
