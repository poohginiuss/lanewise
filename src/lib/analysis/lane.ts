import {
  findPlayer,
  frameNear,
  laneOpponent,
  type Match,
  type Player,
  type Position,
  type Timeline,
} from "@/lib/lol/model";
import { RIFT_QUEUES } from "@/lib/lol/queues";

/*
  Coach report: every stat is compared with the player's direct lane opponent
  in the same game. Matchmaking pairs players of similar MMR, so the opponent
  is a rank-fair benchmark without needing population statistics.
*/

export type MetricKey =
  | "csAt10"
  | "goldAt15"
  | "xpAt15"
  | "earlyDeaths"
  | "leadAt14"
  | "deaths"
  | "vision"
  | "killParticipation"
  | "damageShare"
  | "soloKills"
  | "objectives";

type Format = "number" | "decimal" | "percent" | "gold";

interface MetricDef {
  label: string;
  format: Format;
  /** False for stats where lower is better (deaths). */
  higherIsBetter: boolean;
  /** The size of difference that matters — used to rank gaps fairly. */
  scale: number;
  /** Roles where the comparison is noise (supports don't farm). */
  skip?: Position[];
}

export const METRICS: Record<MetricKey, MetricDef> = {
  csAt10: { label: "CS at 10:00", format: "number", higherIsBetter: true, scale: 10, skip: ["UTILITY"] },
  goldAt15: { label: "Gold at 15:00", format: "gold", higherIsBetter: true, scale: 600 },
  xpAt15: { label: "XP at 15:00", format: "number", higherIsBetter: true, scale: 500 },
  earlyDeaths: { label: "Deaths before 14:00", format: "decimal", higherIsBetter: false, scale: 0.6 },
  leadAt14: { label: "Won lane (20%+ lead at 14:00)", format: "percent", higherIsBetter: true, scale: 0.2 },
  deaths: { label: "Deaths per game", format: "decimal", higherIsBetter: false, scale: 1.5 },
  vision: { label: "Vision score / min", format: "decimal", higherIsBetter: true, scale: 0.25 },
  killParticipation: { label: "Kill participation", format: "percent", higherIsBetter: true, scale: 0.08 },
  damageShare: { label: "Share of team damage", format: "percent", higherIsBetter: true, scale: 0.05, skip: ["UTILITY"] },
  soloKills: { label: "Solo kills per game", format: "decimal", higherIsBetter: true, scale: 0.6, skip: ["UTILITY"] },
  objectives: { label: "Epic monster takedowns", format: "decimal", higherIsBetter: true, scale: 0.7 },
};

export interface LaneGame {
  matchId: string;
  win: boolean;
  position: Position;
  championId: number;
  opponentChampionId: number;
  values: Partial<Record<MetricKey, { you: number; opponent: number }>>;
}

export interface MetricSummary {
  key: MetricKey;
  label: string;
  format: Format;
  higherIsBetter: boolean;
  games: number;
  you: number;
  opponent: number;
  /** you − opponent. */
  diff: number;
  /** Games where the player came out worse than the opponent. */
  behind: number;
  /** Gap in units of `scale`, positive = better than the opponent. */
  score: number;
}

export interface LaneReport {
  games: LaneGame[];
  metrics: MetricSummary[];
  levers: MetricSummary[];
  strengths: MetricSummary[];
  mainPosition: Position | null;
  timelineGames: number;
}

const MIN_GAMES = 5;
const EARLY_MS = 14 * 60 * 1000;

function earlyDeaths(timeline: Timeline, participantId: number): number {
  return timeline.kills.filter((k) => k.victim === participantId && k.t < EARLY_MS).length;
}

function laneGame(match: Match, me: Player, opp: Player, timeline?: Timeline): LaneGame {
  const values: LaneGame["values"] = {};
  const put = (key: MetricKey, you: number | null | undefined, opponent: number | null | undefined) => {
    if (you == null || opponent == null) return;
    if (METRICS[key].skip?.includes(me.position!)) return;
    values[key] = { you, opponent };
  };

  put("csAt10", me.csAt10, opp.csAt10);
  put(
    "leadAt14",
    me.leadAt14 === null ? null : Number(me.leadAt14),
    opp.leadAt14 === null ? null : Number(opp.leadAt14),
  );
  put("deaths", me.deaths, opp.deaths);
  put("vision", me.visionPerMinute, opp.visionPerMinute);
  put("killParticipation", me.killParticipation, opp.killParticipation);
  put("damageShare", me.damageShare, opp.damageShare);
  put("soloKills", me.soloKills, opp.soloKills);
  put("objectives", me.objectives, opp.objectives);

  if (timeline) {
    const at15 = frameNear(timeline, 15 * 60_000);
    const mine = at15?.players[me.participantId];
    const theirs = at15?.players[opp.participantId];
    if (mine && theirs) {
      put("goldAt15", mine.gold, theirs.gold);
      put("xpAt15", mine.xp, theirs.xp);
    }
    // Early deaths only count if the game reached the 14-minute mark.
    if (match.duration * 1000 >= EARLY_MS) {
      put("earlyDeaths", earlyDeaths(timeline, me.participantId), earlyDeaths(timeline, opp.participantId));
    }
  }

  return {
    matchId: match.id,
    win: me.win,
    position: me.position!,
    championId: me.championId,
    opponentChampionId: opp.championId,
    values,
  };
}

/** Lane-comparable games: matchmade Summoner's Rift, not remade, opponent known. */
export function laneGames(
  matches: Match[],
  puuid: string,
  timelines: Map<string, Timeline> = new Map(),
): LaneGame[] {
  return matches.flatMap((match) => {
    if (match.remake || !RIFT_QUEUES.has(match.queueId)) return [];
    const me = findPlayer(match, puuid);
    const opp = me && laneOpponent(match, me);
    return me && opp ? [laneGame(match, me, opp, timelines.get(match.id))] : [];
  });
}

/* -------------------------------------------------------------------------- */
/* Training plan and trend                                                     */
/* -------------------------------------------------------------------------- */

export interface PlanGoal {
  key: MetricKey;
  /** Newest first: did you beat (or match) your opponent on this stat? */
  results: boolean[];
  hits: number;
  /** Comparisons to win over the next stretch of games. */
  target: number;
}

const beat = (key: MetricKey, v: { you: number; opponent: number }) =>
  METRICS[key].higherIsBetter ? v.you >= v.opponent : v.you <= v.opponent;

/** For each lever: the last 10 comparisons and a reachable target. */
export function trainingPlan(report: LaneReport): PlanGoal[] {
  return report.levers.map((lever) => {
    const results = report.games
      .flatMap((g) => (g.values[lever.key] ? [beat(lever.key, g.values[lever.key]!)] : []))
      .slice(0, 10);
    const hits = results.filter(Boolean).length;
    return {
      key: lever.key,
      results,
      hits,
      target: Math.min(results.length, Math.max(hits + 2, Math.ceil(results.length * 0.6))),
    };
  });
}

export interface TrendRow {
  key: "winRate" | MetricKey;
  label: string;
  format: MetricSummary["format"];
  higherIsBetter: boolean;
  /** Average gap to the opponent (or win rate) in each half. */
  earlier: number;
  recent: number;
}

export interface Trend {
  earlierGames: number;
  recentGames: number;
  rows: TrendRow[];
}

const TREND_METRICS: MetricKey[] = ["csAt10", "deaths", "vision", "killParticipation", "damageShare", "objectives"];

/** Newer half of the games against the older half; null under 10 games. */
export function analyzeTrend(report: LaneReport): Trend | null {
  const games = report.games; // newest first
  if (games.length < 10) return null;
  const half = Math.floor(games.length / 2);
  const recent = games.slice(0, half);
  const earlier = games.slice(half);

  const winRate = (list: LaneGame[]) => list.filter((g) => g.win).length / list.length;
  const gap = (list: LaneGame[], key: MetricKey) => {
    const rows = list.flatMap((g) => (g.values[key] ? [g.values[key]!] : []));
    return rows.length >= 3 ? rows.reduce((s, r) => s + r.you - r.opponent, 0) / rows.length : null;
  };

  const rows: TrendRow[] = [
    { key: "winRate", label: "Win rate", format: "percent", higherIsBetter: true, earlier: winRate(earlier), recent: winRate(recent) },
  ];
  for (const key of TREND_METRICS) {
    const a = gap(earlier, key);
    const b = gap(recent, key);
    if (a === null || b === null) continue;
    const def = METRICS[key];
    rows.push({ key, label: `${def.label} vs opponent`, format: def.format, higherIsBetter: def.higherIsBetter, earlier: a, recent: b });
  }
  return { earlierGames: earlier.length, recentGames: recent.length, rows };
}

/** Newest lane-comparable games — the ones worth spending timeline requests on. */
export function recentLaneMatchIds(matches: Match[], puuid: string, count: number): string[] {
  return laneGames(matches, puuid)
    .slice(0, count)
    .map((g) => g.matchId);
}

function summarize(key: MetricKey, games: LaneGame[]): MetricSummary | null {
  const def = METRICS[key];
  const rows = games.flatMap((g) => (g.values[key] ? [g.values[key]!] : []));
  if (rows.length < MIN_GAMES) return null;

  const you = rows.reduce((s, r) => s + r.you, 0) / rows.length;
  const opponent = rows.reduce((s, r) => s + r.opponent, 0) / rows.length;
  const diff = you - opponent;
  const behind = rows.filter((r) =>
    def.higherIsBetter ? r.you < r.opponent : r.you > r.opponent,
  ).length;

  return {
    key,
    label: def.label,
    format: def.format,
    higherIsBetter: def.higherIsBetter,
    games: rows.length,
    you,
    opponent,
    diff,
    behind,
    score: ((def.higherIsBetter ? diff : -diff) / def.scale),
  };
}

export function analyzeLane(
  matches: Match[],
  puuid: string,
  timelines: Map<string, Timeline> = new Map(),
): LaneReport {
  const games = laneGames(matches, puuid, timelines);
  const metrics = (Object.keys(METRICS) as MetricKey[])
    .map((key) => summarize(key, games))
    .filter((m): m is MetricSummary => m !== null);

  // Overlapping stats (gold/XP at 15 vs winning lane) would repeat one story;
  // keep the stronger signal of each group.
  const groups: MetricKey[][] = [["goldAt15", "xpAt15", "leadAt14"], ["deaths", "earlyDeaths"]];
  const representative = (list: MetricSummary[], pick: (a: MetricSummary, b: MetricSummary) => boolean) =>
    list.filter((m) => {
      const group = groups.find((g) => g.includes(m.key));
      if (!group) return true;
      return !list.some((o) => o !== m && group.includes(o.key) && pick(o, m));
    });

  const levers = representative(
    metrics.filter((m) => m.score <= -0.35),
    (a, b) => a.score < b.score,
  )
    .sort((a, b) => a.score - b.score)
    .slice(0, 3);

  const strengths = representative(
    metrics.filter((m) => m.score >= 0.35),
    (a, b) => a.score > b.score,
  )
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const counts = new Map<Position, number>();
  for (const g of games) counts.set(g.position, (counts.get(g.position) ?? 0) + 1);
  const mainPosition = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  return {
    games,
    metrics,
    levers,
    strengths,
    mainPosition,
    timelineGames: games.filter((g) => timelines.has(g.matchId)).length,
  };
}
