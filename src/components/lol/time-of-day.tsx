"use client";

import * as React from "react";
import { WinRateColumns, type ColumnDatum } from "./charts";
import { Panel } from "./states";

const noopSubscribe = () => () => {};

const PARTS = [
  { key: "night", label: "Night 0–6", from: 0 },
  { key: "morning", label: "Morning 6–12", from: 6 },
  { key: "afternoon", label: "Afternoon 12–18", from: 12 },
  { key: "evening", label: "Evening 18–24", from: 18 },
];

/**
 * Win rate by time of day. Computed in the browser so the hours are the
 * viewer's own time zone; the server renders a placeholder.
 */
export function TimeOfDay({ games }: { games: { startedAt: number; win: boolean }[] }) {
  const mounted = React.useSyncExternalStore(noopSubscribe, () => true, () => false);

  const data: ColumnDatum[] = React.useMemo(
    () =>
      PARTS.map((part, i) => {
        const to = PARTS[i + 1]?.from ?? 24;
        const inPart = mounted
          ? games.filter((g) => {
              const hour = new Date(g.startedAt).getHours();
              return hour >= part.from && hour < to;
            })
          : [];
        const wins = inPart.filter((g) => g.win).length;
        return {
          key: part.key,
          label: part.label,
          games: inPart.length,
          winRate: inPart.length ? wins / inPart.length : null,
        };
      }),
    [games, mounted],
  );

  const overall = games.length ? games.filter((g) => g.win).length / games.length : 0;
  const worst = data
    .filter((d) => d.games >= 4 && d.winRate !== null)
    .sort((a, b) => a.winRate! - b.winRate!)[0];
  const flagged = worst && overall - worst.winRate! >= 0.15 ? worst.key : undefined;

  return (
    <Panel id="time-of-day" title="Time of day" description="Game start times in your own time zone.">
      {mounted ? (
        <div className="flex flex-col gap-4">
          {flagged && worst && (
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{worst.label}</span> is your worst
              window: {Math.round(worst.winRate! * 100)}% over {worst.games} games, against{" "}
              {Math.round(overall * 100)}% overall.
            </p>
          )}
          <WinRateColumns
            data={data.map((d) => ({ ...d, emphasis: d.key === flagged ? "bad" : undefined }))}
            overall={overall}
            caption="Win rate by when the game started"
          />
        </div>
      ) : (
        <div className="h-44" />
      )}
    </Panel>
  );
}
