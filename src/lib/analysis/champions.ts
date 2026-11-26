import { findPlayer, type Match, type Position } from "@/lib/lol/model";
import { RIFT_QUEUES } from "@/lib/lol/queues";

/* Per-champion results and a keep / bench read on the champion pool. */

export type PoolVerdict = "core" | "promising" | "struggling" | "neutral";

export interface ChampionStat {
  championId: number;
  games: number;
  wins: number;
  winRate: number;
  kills: number;
  deaths: number;
  assists: number;
  /** (kills + assists) / deaths, with deaths floored at 1. */
  kda: number;
  csPerMinute: number;
  positions: Position[];
  verdict: PoolVerdict;
}

function verdictFor(games: number, winRate: number): PoolVerdict {
  if (games >= 4 && winRate >= 0.55) return "core";
  if (games >= 4 && winRate <= 0.4) return "struggling";
  if (games >= 2 && games < 4 && winRate >= 0.67) return "promising";
  return "neutral";
}

export function championStats(matches: Match[], puuid: string): ChampionStat[] {
  const byChampion = new Map<number, { match: Match; me: NonNullable<ReturnType<typeof findPlayer>> }[]>();
  for (const match of matches) {
    if (match.remake || !RIFT_QUEUES.has(match.queueId)) continue;
    const me = findPlayer(match, puuid);
    if (!me) continue;
    const list = byChampion.get(me.championId) ?? [];
    list.push({ match, me });
    byChampion.set(me.championId, list);
  }

  return [...byChampion.entries()]
    .map(([championId, rows]) => {
      const games = rows.length;
      const wins = rows.filter((r) => r.me.win).length;
      const sum = (pick: (r: (typeof rows)[number]) => number) =>
        rows.reduce((s, r) => s + pick(r), 0);
      const kills = sum((r) => r.me.kills) / games;
      const deaths = sum((r) => r.me.deaths) / games;
      const assists = sum((r) => r.me.assists) / games;
      const minutes = sum((r) => r.match.duration) / 60;
      return {
        championId,
        games,
        wins,
        winRate: wins / games,
        kills,
        deaths,
        assists,
        kda: (kills + assists) / Math.max(1, deaths),
        csPerMinute: minutes ? sum((r) => r.me.cs) / minutes : 0,
        positions: [...new Set(rows.flatMap((r) => (r.me.position ? [r.me.position] : [])))],
        verdict: verdictFor(games, wins / games),
      };
    })
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate);
}

/* -------------------------------------------------------------------------- */
/* Autofill                                                                    */
/* -------------------------------------------------------------------------- */

export interface AssignmentBucket {
  reason: string;
  label: string;
  games: number;
  wins: number;
  winRate: number | null;
}

export interface AutofillReport {
  /** Games with role-assignment data (role queues only). */
  games: number;
  buckets: AssignmentBucket[];
  /** Roles the player was autofilled into, most common first. */
  autofilledInto: { position: Position; games: number }[];
  /** Win-rate gap between main-role games and autofilled games. */
  gap: number | null;
}

const REASON_LABEL: Record<string, string> = {
  PRIMARY: "Primary role",
  SECONDARY: "Secondary role",
  AUTOFILL: "Autofilled",
};

export function analyzeAutofill(matches: Match[], puuid: string): AutofillReport {
  const rows = matches.flatMap((match) => {
    const me = findPlayer(match, puuid);
    return me?.role && !match.remake ? [{ me, reason: me.role.reason }] : [];
  });

  const buckets = ["PRIMARY", "SECONDARY", "AUTOFILL"].map((reason) => {
    const inBucket = rows.filter((r) => r.reason === reason);
    const wins = inBucket.filter((r) => r.me.win).length;
    return {
      reason,
      label: REASON_LABEL[reason],
      games: inBucket.length,
      wins,
      winRate: inBucket.length ? wins / inBucket.length : null,
    };
  });

  const into = new Map<Position, number>();
  for (const r of rows) {
    const position = r.me.role?.assigned;
    if (r.reason === "AUTOFILL" && position) into.set(position, (into.get(position) ?? 0) + 1);
  }

  const [primary, , autofill] = buckets;
  return {
    games: rows.length,
    buckets,
    autofilledInto: [...into.entries()]
      .map(([position, games]) => ({ position, games }))
      .sort((a, b) => b.games - a.games),
    gap:
      primary.winRate !== null && autofill.winRate !== null && autofill.games >= 3
        ? primary.winRate - autofill.winRate
        : null,
  };
}
