import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { StaticData } from "@/lib/ddragon";
import { leverAdvice } from "@/lib/analysis/advice";
import { championStats, type ChampionStat, type PoolVerdict } from "@/lib/analysis/champions";
import { analyzeLane } from "@/lib/analysis/lane";
import { analyzeSessions } from "@/lib/analysis/sessions";
import { kdaRatio, percent } from "@/lib/lol/format";
import { POSITION_LABEL, POSITIONS, findPlayer, type Match } from "@/lib/lol/model";
import { cn } from "@/lib/utils";
import { ChampionIcon } from "./icons";
import { WinLossBar } from "./rank";
import { Panel } from "./states";

/** Headline numbers for the loaded window of games. */
export function SummaryCard({ matches, puuid }: { matches: Match[]; puuid: string }) {
  const rows = matches.flatMap((m) => {
    const me = findPlayer(m, puuid);
    return me && !m.remake ? [{ m, me }] : [];
  });
  const wins = rows.filter((r) => r.me.win).length;
  const losses = rows.length - wins;
  const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + pick(r), 0);
  const kills = sum((r) => r.me.kills);
  const deaths = sum((r) => r.me.deaths);
  const assists = sum((r) => r.me.assists);
  const kpRows = rows.filter((r) => r.me.killParticipation !== null);
  const kp = kpRows.length ? kpRows.reduce((s, r) => s + r.me.killParticipation!, 0) / kpRows.length : null;

  const positions = POSITIONS.map((p) => ({
    position: p,
    games: rows.filter((r) => r.me.position === p).length,
  })).filter((p) => p.games > 0);
  const maxPosition = Math.max(1, ...positions.map((p) => p.games));

  const n = rows.length || 1;
  return (
    <Panel title={`Last ${rows.length} games`} id="summary">
      <div className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="font-display text-3xl font-bold text-foreground">
              {rows.length ? percent(wins / rows.length) : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              {wins}W {losses}L
            </p>
          </div>
          <div className="text-right">
            <p className="font-display text-lg font-bold text-foreground">
              {kdaRatio(kills, deaths, assists)} <span className="text-xs font-medium text-muted-foreground">KDA</span>
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {(kills / n).toFixed(1)} / {(deaths / n).toFixed(1)} / {(assists / n).toFixed(1)}
              {kp !== null && ` · KP ${percent(kp)}`}
            </p>
          </div>
        </div>
        <WinLossBar wins={wins} losses={losses} />

        {positions.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-muted-foreground">Roles played</p>
            <ul className="flex flex-col gap-1">
              {positions.map(({ position, games }) => (
                <li key={position} className="grid grid-cols-[4rem_1fr_2rem] items-center gap-2 text-xs">
                  <span className="text-foreground">{POSITION_LABEL[position]}</span>
                  <span className="h-1.5 rounded-full bg-secondary" aria-hidden>
                    <span
                      className="block h-full rounded-full bg-primary"
                      style={{ width: `${(games / maxPosition) * 100}%` }}
                    />
                  </span>
                  <span className="text-right text-muted-foreground tabular-nums">{games}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Panel>
  );
}

const VERDICT_CHIP: Record<PoolVerdict, { label: string; className: string } | null> = {
  core: { label: "Core pick", className: "bg-primary-light text-primary-light-foreground" },
  promising: { label: "Promising", className: "bg-success-light text-success-light-foreground" },
  struggling: { label: "Struggling", className: "bg-danger-light text-danger-light-foreground" },
  neutral: null,
};

export function ChampionRow({ stat, dd }: { stat: ChampionStat; dd: StaticData }) {
  const chip = VERDICT_CHIP[stat.verdict];
  return (
    <li className="flex items-center gap-3">
      <ChampionIcon dd={dd} id={stat.championId} size={36} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-foreground">
            {dd.champions.get(stat.championId)?.name ?? "Unknown"}
          </span>
          {chip && (
            <span className={cn("rounded px-1.5 text-[10px] font-semibold", chip.className)}>{chip.label}</span>
          )}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {stat.kills.toFixed(1)} / {stat.deaths.toFixed(1)} / {stat.assists.toFixed(1)} · {stat.csPerMinute.toFixed(1)} CS/min
        </span>
      </div>
      <div className="text-right">
        <p className={cn("text-sm font-semibold tabular-nums", stat.winRate >= 0.5 ? "text-foreground" : "text-danger-light-foreground")}>
          {percent(stat.winRate)}
        </p>
        <p className="text-xs text-muted-foreground">
          {stat.games} game{stat.games === 1 ? "" : "s"}
        </p>
      </div>
    </li>
  );
}

export function ChampionPoolCard({
  matches,
  puuid,
  dd,
  limit = 6,
}: {
  matches: Match[];
  puuid: string;
  dd: StaticData;
  limit?: number;
}) {
  const stats = championStats(matches, puuid).slice(0, limit);
  if (!stats.length) return null;
  return (
    <Panel title="Champions" description="Summoner's Rift games in this window." id="champions">
      <ul className="flex flex-col gap-3">
        {stats.map((stat) => (
          <ChampionRow key={stat.championId} stat={stat} dd={dd} />
        ))}
      </ul>
    </Panel>
  );
}

/** The single most useful coaching line, linking to the full report. */
export function CoachTeaser({
  matches,
  puuid,
  coachPath,
}: {
  matches: Match[];
  puuid: string;
  coachPath: string;
}) {
  const lane = analyzeLane(matches, puuid);
  const tilt = analyzeSessions(matches, puuid);
  const lever = lane.levers[0];
  const advice = lever && leverAdvice(lever, { mainPosition: lane.mainPosition });

  return (
    <section
      aria-labelledby="coach-teaser-title"
      className="relative overflow-hidden rounded-2xl bg-card p-5 ring-1 ring-inset ring-primary-ring"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,hsl(var(--primary)/0.16),transparent_60%)]"
      />
      <div className="relative flex flex-col gap-3">
        <p className="text-xs font-semibold tracking-wide text-primary-light-foreground uppercase">Coach</p>
        <h2 id="coach-teaser-title" className="font-display text-lg font-bold text-foreground">
          {advice ? advice.title : lane.games.length >= 5 ? "No big gaps against your lane opponents" : "Play a few more ranked or draft games"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {advice
            ? advice.body
            : lane.games.length >= 5
              ? "You keep up with the opponents in your role across the stats we track."
              : "The coach compares you with your lane opponent in Summoner's Rift games with assigned roles."}
        </p>
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Tilt guard:</span> {tilt.verdict.headline}.
        </p>
        <Link
          href={coachPath}
          className="inline-flex w-max items-center gap-1.5 text-sm font-semibold text-primary-light-foreground hover:underline"
        >
          Open the full coach report <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
