import type { LeagueEntryDto } from "@/lib/riot/types";
import { percent, queueTypeLabel, tierLabel } from "@/lib/lol/format";
import { cn } from "@/lib/utils";
import { RankCrest } from "./icons";

/** Wins and losses as one slim bar: blue wins, red losses, 2px surface gap. */
export function WinLossBar({ wins, losses, className }: { wins: number; losses: number; className?: string }) {
  const total = wins + losses;
  if (!total) return null;
  return (
    <div className={cn("flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full", className)} aria-hidden>
      {wins > 0 && <span className="rounded-l-full bg-primary" style={{ flexGrow: wins }} />}
      {losses > 0 && <span className="rounded-r-full bg-danger" style={{ flexGrow: losses }} />}
    </div>
  );
}

export function RankCard({ entry, queueType }: { entry?: LeagueEntryDto; queueType: string }) {
  const label = queueTypeLabel(queueType);

  if (!entry) {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-card-alt p-3 ring-1 ring-inset ring-border">
        <span className="flex size-12 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-muted-foreground">
          —
        </span>
        <div className="flex flex-col">
          <span className="text-xs text-muted-foreground">{label}</span>
          <span className="text-sm font-semibold text-foreground">Unranked</span>
        </div>
      </div>
    );
  }

  const total = entry.wins + entry.losses;
  return (
    <div className="flex items-center gap-3 rounded-xl bg-card-alt p-3 ring-1 ring-inset ring-border">
      <RankCrest tier={entry.tier} size={48} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-base font-bold text-foreground">
            {tierLabel(entry.tier, entry.rank)}
          </span>
          <span className="text-sm text-muted-foreground">{entry.leaguePoints} LP</span>
        </span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>
            {entry.wins}W {entry.losses}L
          </span>
          <span className="font-semibold text-foreground">{total ? percent(entry.wins / total) : "—"}</span>
          {entry.hotStreak && (
            <span className="rounded bg-danger-light px-1.5 text-[10px] font-semibold text-danger-light-foreground">
              Hot streak
            </span>
          )}
        </span>
        <WinLossBar wins={entry.wins} losses={entry.losses} />
      </div>
    </div>
  );
}
