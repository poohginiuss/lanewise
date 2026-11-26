import { findPlayer, frameNear, type Match, type Timeline } from "@/lib/lol/model";

/*
  Throws and comebacks: the team gold difference through each game, from
  timelines. A 3,000-gold swing is roughly a won fight plus an objective —
  large enough that losing it (or winning from it) says something.
*/

const SWING = 3_000;
const CALM = 1_500;
const MIN_GAMES = 3;

export type LeadKind = "throw" | "comeback" | "stomp" | "stomped" | "close";

export interface LeadGame {
  matchId: string;
  win: boolean;
  championId: number;
  /** Your team's gold minus theirs at each frame. */
  points: { minute: number; diff: number }[];
  maxLead: number;
  maxDeficit: number;
  at15: number | null;
  kind: LeadKind;
}

export interface WinRecord {
  games: number;
  wins: number;
}

export interface LeadReport {
  games: LeadGame[];
  /** Games where your team led by 3,000+ at some point. */
  leads: WinRecord;
  /** Games where your team trailed by 3,000+ at some point. */
  deficits: WinRecord;
  ahead15: WinRecord;
  behind15: WinRecord;
  verdict: { tone: "good" | "bad" | "neutral"; headline: string; detail: string; tip?: string };
}

function kindOf(win: boolean, maxLead: number, maxDeficit: number): LeadKind {
  if (!win && maxLead >= SWING) return "throw";
  if (win && maxDeficit <= -SWING) return "comeback";
  if (win && maxDeficit > -CALM) return "stomp";
  if (!win && maxLead < CALM) return "stomped";
  return "close";
}

const record = (games: LeadGame[], pick: (g: LeadGame) => boolean): WinRecord => {
  const hits = games.filter(pick);
  return { games: hits.length, wins: hits.filter((g) => g.win).length };
};

const pct = (r: WinRecord) => Math.round((r.wins / r.games) * 100);

export function analyzeLeads(matches: Match[], timelines: Map<string, Timeline>, puuid: string): LeadReport {
  const games: LeadGame[] = [];

  for (const match of matches) {
    const timeline = timelines.get(match.id);
    const me = findPlayer(match, puuid);
    if (!timeline || !me || match.remake) continue;

    const mine = match.players.filter((p) => p.teamId === me.teamId).map((p) => p.participantId);
    const theirs = match.players.filter((p) => p.teamId !== me.teamId).map((p) => p.participantId);
    const diffAt = (players: Timeline["frames"][number]["players"]) =>
      mine.reduce((s, id) => s + (players[id]?.gold ?? 0), 0) -
      theirs.reduce((s, id) => s + (players[id]?.gold ?? 0), 0);

    const points = timeline.frames.map((f) => ({ minute: f.t / 60_000, diff: diffAt(f.players) }));
    const diffs = points.map((p) => p.diff);
    const maxLead = Math.max(0, ...diffs);
    const maxDeficit = Math.min(0, ...diffs);
    const frame15 = frameNear(timeline, 15 * 60_000);

    games.push({
      matchId: match.id,
      win: me.win,
      championId: me.championId,
      points,
      maxLead,
      maxDeficit,
      at15: frame15 ? diffAt(frame15.players) : null,
      kind: kindOf(me.win, maxLead, maxDeficit),
    });
  }

  const leads = record(games, (g) => g.maxLead >= SWING);
  const deficits = record(games, (g) => g.maxDeficit <= -SWING);
  const ahead15 = record(games, (g) => g.at15 !== null && g.at15 > 0);
  const behind15 = record(games, (g) => g.at15 !== null && g.at15 < 0);

  return { games, leads, deficits, ahead15, behind15, verdict: verdictFor(games.length, leads, deficits) };
}

function verdictFor(total: number, leads: WinRecord, deficits: WinRecord): LeadReport["verdict"] {
  if (leads.games >= MIN_GAMES && leads.wins / leads.games < 0.6) {
    return {
      tone: "bad",
      headline: `Leads slip away: ${pct(leads)}% of 3k-gold leads became wins`,
      detail: `Your team was 3,000+ gold ahead in ${leads.games} games and won ${leads.wins} of them.`,
      tip: "Once you're ahead, trade kills for objectives: group for dragon and Baron, and siege with vision instead of chasing into fog.",
    };
  }
  if (deficits.games >= MIN_GAMES && deficits.wins / deficits.games >= 0.4) {
    return {
      tone: "good",
      headline: `You claw back: ${pct(deficits)}% of 3k-gold deficits turned into wins`,
      detail: `Your team fell 3,000+ gold behind in ${deficits.games} games and still won ${deficits.wins}.`,
      tip: "Keep playing for picks and scaling when behind — it works for you.",
    };
  }
  if (leads.games >= MIN_GAMES) {
    return {
      tone: "good",
      headline: `You close out: ${pct(leads)}% of 3k-gold leads became wins`,
      detail: `Your team was 3,000+ gold ahead in ${leads.games} games and won ${leads.wins} of them.`,
    };
  }
  return {
    tone: "neutral",
    headline: total ? "Not enough big swings yet" : "No timelines loaded",
    detail: total
      ? `Only ${leads.games} of ${total} recent games had a 3,000-gold lead and ${deficits.games} a 3,000-gold deficit.`
      : "Gold swings come from match timelines.",
  };
}
