import { findPlayer, type Match } from "@/lib/lol/model";
import { RIFT_QUEUES } from "@/lib/lol/queues";

/* Win rate by game length: do the player's games fall off late, or go wrong early? */

const MIN_BUCKET = 4;
const MIN_GAP = 0.15;

export interface LengthBucket {
  key: "short" | "mid" | "long";
  label: string;
  games: number;
  wins: number;
  winRate: number | null;
}

export interface LengthReport {
  games: number;
  buckets: LengthBucket[];
  verdict: { kind: "late" | "early" | "steady" | "insufficient"; headline: string; detail: string; tip?: string };
}

const BINS: { key: LengthBucket["key"]; label: string; maxMinutes: number }[] = [
  { key: "short", label: "Under 25 min", maxMinutes: 25 },
  { key: "mid", label: "25–35 min", maxMinutes: 35 },
  { key: "long", label: "35+ min", maxMinutes: Infinity },
];

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function analyzeGameLength(matches: Match[], puuid: string): LengthReport {
  const rows = matches.flatMap((m) => {
    const me = findPlayer(m, puuid);
    return me && !m.remake && RIFT_QUEUES.has(m.queueId) ? [{ minutes: m.duration / 60, win: me.win }] : [];
  });

  const buckets = BINS.map((bin, i) => {
    const min = i === 0 ? 0 : BINS[i - 1].maxMinutes;
    const inBin = rows.filter((r) => r.minutes >= min && r.minutes < bin.maxMinutes);
    const wins = inBin.filter((r) => r.win).length;
    return { key: bin.key, label: bin.label, games: inBin.length, wins, winRate: inBin.length ? wins / inBin.length : null };
  });

  const [short, , long] = buckets;
  const comparable =
    short.games >= MIN_BUCKET && long.games >= MIN_BUCKET && short.winRate !== null && long.winRate !== null;

  let verdict: LengthReport["verdict"];
  if (rows.length < 10) {
    verdict = { kind: "insufficient", headline: "Not enough games yet", detail: `Found ${rows.length} Summoner's Rift games; need at least 10.` };
  } else if (comparable && short.winRate! - long.winRate! >= MIN_GAP) {
    verdict = {
      kind: "late",
      headline: `You fall off late: ${pct(long.winRate!)} in games over 35 minutes`,
      detail: `You win ${pct(short.winRate!)} of games that end before 25 minutes, but ${pct(long.winRate!)} of long ones (${long.games} games).`,
      tip: "Push leads before 30 minutes: turn kills into towers and dragons, and lean on champions that end games early.",
    };
  } else if (comparable && long.winRate! - short.winRate! >= MIN_GAP) {
    verdict = {
      kind: "early",
      headline: `Short games go against you: ${pct(short.winRate!)} under 25 minutes`,
      detail: `Games that end early are mostly lost early. You win ${pct(long.winRate!)} once a game goes past 35 minutes.`,
      tip: "Your early game is the leak — the Coach tab shows which lane stats fall behind.",
    };
  } else {
    verdict = {
      kind: "steady",
      headline: "Game length doesn't change your odds much",
      detail: "Your win rate holds up in short and long games alike.",
    };
  }

  return { games: rows.length, buckets, verdict };
}
