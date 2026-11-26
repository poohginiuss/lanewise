import type { Match } from "@/lib/lol/model";

/*
  "Tilt guard": how a player's results change within a play session. Games
  start a new session after an hour-long break. Every claim needs enough games
  behind it, and the verdict only fires on a clear gap in win rate.
*/

const SESSION_GAP_MS = 60 * 60 * 1000;
/** A pattern must move win rate by at least this much to be called out. */
const MIN_GAP = 0.12;
const MIN_BUCKET = 4;

export interface SessionGame {
  matchId: string;
  startedAt: number;
  endedAt: number;
  win: boolean;
}

export interface Session {
  games: SessionGame[];
  wins: number;
  losses: number;
}

export interface Bucket {
  key: string;
  label: string;
  games: number;
  wins: number;
  /** Null when there are no games in the bucket. */
  winRate: number | null;
}

export type TiltVerdict =
  | { kind: "insufficient"; headline: string; detail: string }
  | { kind: "steady"; headline: string; detail: string }
  | {
      kind: "tilt" | "fatigue" | "warmup";
      headline: string;
      detail: string;
      /** Suggested stopping rule, e.g. "Stop after 2 losses in a row". */
      rule: string;
      /** Key of the bucket that shows the problem, for highlighting. */
      bucket: string;
    };

export interface CurrentSession {
  games: number;
  wins: number;
  losses: number;
  /** Consecutive results at the end of the session, e.g. 2 losses. */
  streak: { win: boolean; count: number };
  /** Historical win rate in the situation the player is in right now. */
  nextGame: Bucket | null;
}

export interface TiltReport {
  games: number;
  winRate: number;
  sessions: Session[];
  byGameNumber: Bucket[];
  afterResult: Bucket[];
  verdict: TiltVerdict;
  /** Set when the player's last game ended less than an hour ago. */
  current: CurrentSession | null;
  /** Start and end timestamps, for client-side time-of-day charts. */
  timeline: SessionGame[];
}

function bucket(key: string, label: string, games: SessionGame[]): Bucket {
  const wins = games.filter((g) => g.win).length;
  return { key, label, games: games.length, wins, winRate: games.length ? wins / games.length : null };
}

const pct = (value: number) => `${Math.round(value * 100)}%`;
const games = (n: number) => `${n} game${n === 1 ? "" : "s"}`;

function splitSessions(ordered: SessionGame[]): Session[] {
  const sessions: Session[] = [];
  let current: SessionGame[] = [];

  for (const game of ordered) {
    const previous = current[current.length - 1];
    if (previous && game.startedAt - previous.endedAt > SESSION_GAP_MS) {
      sessions.push(toSession(current));
      current = [];
    }
    current.push(game);
  }
  if (current.length) sessions.push(toSession(current));
  return sessions;
}

function toSession(games: SessionGame[]): Session {
  const wins = games.filter((g) => g.win).length;
  return { games, wins, losses: games.length - wins };
}

/** Consecutive losses (negative) or wins (positive) right before `index`. */
function runBefore(session: SessionGame[], index: number): number {
  if (index === 0) return 0;
  const last = session[index - 1].win;
  let count = 0;
  for (let i = index - 1; i >= 0 && session[i].win === last; i--) count++;
  return last ? count : -count;
}

function afterResultKey(run: number, first: boolean): string {
  if (first) return "first";
  if (run >= 1) return "after-win";
  if (run === -1) return "after-loss";
  return "after-losses";
}

export function analyzeSessions(matches: Match[], puuid: string, now = Date.now()): TiltReport {
  const ordered: SessionGame[] = matches
    .flatMap((m) => {
      const me = m.players.find((p) => p.puuid === puuid);
      return me && !m.remake
        ? [{ matchId: m.id, startedAt: m.startedAt, endedAt: m.endedAt, win: me.win }]
        : [];
    })
    .sort((a, b) => a.startedAt - b.startedAt);

  const sessions = splitSessions(ordered);
  const total = ordered.length;
  const winRate = total ? ordered.filter((g) => g.win).length / total : 0;

  const byNumber: Record<string, SessionGame[]> = { "1": [], "2": [], "3": [], "4+": [] };
  const byResult: Record<string, SessionGame[]> = {
    first: [],
    "after-win": [],
    "after-loss": [],
    "after-losses": [],
  };
  for (const session of sessions) {
    session.games.forEach((game, i) => {
      byNumber[i >= 3 ? "4+" : String(i + 1)].push(game);
      byResult[afterResultKey(runBefore(session.games, i), i === 0)].push(game);
    });
  }

  const byGameNumber = [
    bucket("1", "1st game", byNumber["1"]),
    bucket("2", "2nd game", byNumber["2"]),
    bucket("3", "3rd game", byNumber["3"]),
    bucket("4+", "4th game +", byNumber["4+"]),
  ];
  const afterResult = [
    bucket("first", "First game", byResult.first),
    bucket("after-win", "After a win", byResult["after-win"]),
    bucket("after-loss", "After 1 loss", byResult["after-loss"]),
    bucket("after-losses", "After 2+ losses", byResult["after-losses"]),
  ];

  return {
    games: total,
    winRate,
    sessions,
    byGameNumber,
    afterResult,
    verdict: verdictFor(total, winRate, byGameNumber, afterResult),
    current: currentSession(sessions, afterResult, now),
    timeline: ordered,
  };
}

function verdictFor(
  total: number,
  overall: number,
  byGameNumber: Bucket[],
  afterResult: Bucket[],
): TiltVerdict {
  if (total < 10) {
    return {
      kind: "insufficient",
      headline: "Not enough games yet",
      detail: `Tilt guard needs at least 10 recent games; found ${total}.`,
    };
  }

  const [, , afterLoss, afterLosses] = afterResult;
  const worst = [afterLosses, afterLoss].find(
    (b) => b.games >= MIN_BUCKET && b.winRate !== null && overall - b.winRate >= MIN_GAP,
  );
  if (worst) {
    const stopAfter = worst.key === "after-losses" ? 2 : 1;
    return {
      kind: "tilt",
      headline: `Losses snowball: you win ${pct(worst.winRate!)} ${worst.label.toLowerCase()}`,
      detail: `Your overall win rate is ${pct(overall)}, but it drops to ${pct(worst.winRate!)} in the ${games(worst.games)} you queued ${worst.label.toLowerCase()} in the same session.`,
      rule:
        stopAfter === 2
          ? "Stop for at least 30 minutes after two losses in a row."
          : "Take a break after any loss before queueing again.",
      bucket: worst.key,
    };
  }

  const early = merge(byGameNumber.slice(0, 3));
  const late = byGameNumber[3];
  if (
    late.games >= MIN_BUCKET &&
    early.winRate !== null &&
    late.winRate !== null &&
    early.winRate - late.winRate >= MIN_GAP
  ) {
    return {
      kind: "fatigue",
      headline: `Long sessions cost you: ${pct(late.winRate)} from game 4 onward`,
      detail: `You win ${pct(early.winRate)} of the first three games in a session and ${pct(late.winRate)} after that (${games(late.games)}).`,
      rule: "Cap sessions at three games.",
      bucket: "4+",
    };
  }

  const [first] = byGameNumber;
  const warm = merge(byGameNumber.slice(1));
  if (
    first.games >= MIN_BUCKET &&
    warm.games >= MIN_BUCKET &&
    first.winRate !== null &&
    warm.winRate !== null &&
    warm.winRate - first.winRate >= MIN_GAP
  ) {
    return {
      kind: "warmup",
      headline: `Cold starts: you win ${pct(first.winRate)} of first games`,
      detail: `Your first game of a session wins ${pct(first.winRate)}, versus ${pct(warm.winRate)} once you're warmed up.`,
      rule: "Warm up with a normal game or practice tool before your first ranked game.",
      bucket: "1",
    };
  }

  return {
    kind: "steady",
    headline: "No tilt pattern — you stay steady",
    detail: `Your win rate holds up after losses and deep into sessions (${pct(overall)} overall across ${games(total)}).`,
  };
}

function merge(buckets: Bucket[]): Bucket {
  const gamesCount = buckets.reduce((sum, b) => sum + b.games, 0);
  const wins = buckets.reduce((sum, b) => sum + b.wins, 0);
  return {
    key: "merged",
    label: "merged",
    games: gamesCount,
    wins,
    winRate: gamesCount ? wins / gamesCount : null,
  };
}

function currentSession(
  sessions: Session[],
  afterResult: Bucket[],
  now: number,
): CurrentSession | null {
  const last = sessions[sessions.length - 1];
  const lastGame = last?.games[last.games.length - 1];
  if (!lastGame || now - lastGame.endedAt > SESSION_GAP_MS) return null;

  const run = runBefore(last.games, last.games.length);
  const nextKey = afterResultKey(run, false);
  return {
    games: last.games.length,
    wins: last.wins,
    losses: last.losses,
    streak: { win: run > 0, count: Math.abs(run) },
    nextGame: afterResult.find((b) => b.key === nextKey) ?? null,
  };
}
