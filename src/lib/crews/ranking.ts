import type { Crew, CrewGame, CrewMember } from "./types";

/*
  Crew rankings. Each game scores every player 0–100: winning counts for a
  fifth, and six stats are ranked against everyone else in that lobby, of
  any size (so game length evens out). Stats that depend on the role (damage, gold,
  vision, damage taken) are first compared with the player in the same role
  on the other team, so supports aren't judged on damage like carries. A
  member's crew score is the average of their game scores, pulled towards 50
  until they've played a few games: one lucky game can't top the table. It's
  a performance score for a private group, not a skill rating or MMR.
*/

export const SCORE_PARTS = [
  { key: "win", label: "Won the game", weight: 0.2 },
  { key: "kda", label: "KDA", weight: 0.2 },
  { key: "kp", label: "Kill participation", weight: 0.2 },
  { key: "dpm", label: "Damage to champions, vs same role", weight: 0.15 },
  { key: "vision", label: "Vision score, vs same role", weight: 0.1 },
  { key: "gpm", label: "Gold earned, vs same role", weight: 0.1 },
  { key: "frontline", label: "Damage taken, vs same role", weight: 0.05 },
] as const;

export type PartKey = (typeof SCORE_PARTS)[number]["key"];

/** Games of weight 50 blended into every average (a Bayesian prior). */
export const PRIOR_GAMES = 2;
const MIN_GAMES_FOR_AWARDS = 3;
/** Points between win rate and crew score that count as (un)lucky. */
const LUCK_GAP = 30;

const average = (values: number[]) => (values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0);

/**
 * Each value relative to the average of the player's role in this lobby (the
 * two players who share a position). Players without a clean lane pair (no
 * position in the replay, or a duplicated one) are compared with the whole
 * lobby instead, which keeps their plain ordering.
 */
function versusRole(game: CrewGame, values: number[]): number[] {
  const lobby = average(values);
  const byPosition = new Map<string, number[]>();
  game.players.forEach((p, i) => {
    if (p.position) byPosition.set(p.position, [...(byPosition.get(p.position) ?? []), i]);
  });
  return values.map((value, i) => {
    const pair = byPosition.get(game.players[i].position);
    const lanePair = pair?.length === 2 && game.players[pair[0]].team !== game.players[pair[1]].team;
    const base = lanePair ? (values[pair[0]] + values[pair[1]]) / 2 : lobby;
    return base > 0 ? value / base : 1;
  });
}

/** Share of the lobby each value beats (0..1); ties share the middle. */
function percentiles(values: number[]): number[] {
  const n = values.length;
  if (n < 2) return values.map(() => 0.5);
  return values.map((v) => {
    const below = values.filter((x) => x < v).length;
    const equal = values.filter((x) => x === v).length;
    return (below + (equal - 1) / 2) / (n - 1);
  });
}

/** A game's scores plus the ranked 0–1 part each score is built from. */
export interface GameBreakdown {
  /** 0–100 score for every player, aligned with `game.players`. */
  scores: number[];
  /** Per part, the 0–1 value that went into the score, aligned with `game.players`. */
  parts: Record<PartKey, number[]>;
}

/**
 * The whole of a game's scoring, parts included: the same numbers `gameScores`
 * returns, kept so a member's page can show which parts carried their score.
 */
export function gameBreakdown(game: CrewGame): GameBreakdown {
  const minutes = Math.max(1, game.durationSeconds / 60);
  const teamKills = (team: number) =>
    game.players.filter((p) => p.team === team).reduce((s, p) => s + p.kills, 0);

  const metrics: Record<Exclude<PartKey, "win">, number[]> = {
    kda: game.players.map((p) => (p.kills + p.assists) / Math.max(1, p.deaths)),
    kp: game.players.map((p) => {
      const total = teamKills(p.team);
      return total ? (p.kills + p.assists) / total : 0;
    }),
    dpm: versusRole(game, game.players.map((p) => p.damage / minutes)),
    vision: versusRole(game, game.players.map((p) => p.vision / minutes)),
    gpm: versusRole(game, game.players.map((p) => p.gold / minutes)),
    frontline: versusRole(game, game.players.map((p) => p.damageTaken / minutes)),
  };
  // The result counts as-is; every stat is ranked within this lobby.
  const ranked = Object.fromEntries(
    SCORE_PARTS.map((part) => [
      part.key,
      part.key === "win" ? game.players.map((p) => (p.win ? 1 : 0)) : percentiles(metrics[part.key]),
    ]),
  ) as Record<PartKey, number[]>;

  const scores = game.players.map((_, i) =>
    Math.round(100 * SCORE_PARTS.reduce((s, part) => s + part.weight * ranked[part.key][i], 0)),
  );
  return { scores, parts: ranked };
}

/** 0–100 score for every player in a game, aligned with `game.players`. */
export function gameScores(game: CrewGame): number[] {
  return gameBreakdown(game).scores;
}

export interface GameView {
  game: CrewGame;
  scores: number[];
  /** Index into players of the best player on each side. */
  mvp: number;
  ace: number;
}

function viewGame(game: CrewGame): GameView {
  const scores = gameScores(game);
  const kda = (i: number) => (game.players[i].kills + game.players[i].assists) / Math.max(1, game.players[i].deaths);
  // Scores are whole numbers, so ties happen: KDA settles them.
  const beats = (i: number, top: number) => scores[i] > scores[top] || (scores[i] === scores[top] && kda(i) > kda(top));
  const best = (win: boolean) =>
    game.players.reduce((top, p, i) => (p.win === win && (top === -1 || beats(i, top)) ? i : top), -1);
  return { game, scores, mvp: best(true), ace: best(false) };
}

export interface Standing {
  member: CrewMember;
  rank: number | null;
  games: number;
  wins: number;
  winRate: number | null;
  /** Crew score: average game score, blended towards 50 for small samples. */
  score: number | null;
  kills: number;
  deaths: number;
  assists: number;
  kda: number;
  killParticipation: number;
  damagePerMinute: number;
  visionPerMinute: number;
  csPerMinute: number;
  mvps: number;
  aces: number;
  /** Last results, newest first. */
  form: boolean[];
  champions: { champion: string; games: number }[];
}

/** Ways to order the leaderboard; members without games always go last. */
export const SORTS = {
  score: { label: "Crew score", value: (s: Standing) => s.score ?? 0 },
  winrate: { label: "Win rate", value: (s: Standing) => s.winRate ?? 0 },
  kda: { label: "KDA", value: (s: Standing) => s.kda },
  damage: { label: "Damage", value: (s: Standing) => s.damagePerMinute },
  vision: { label: "Vision", value: (s: Standing) => s.visionPerMinute },
} as const;

export type SortKey = keyof typeof SORTS;

export function isSortKey(value: unknown): value is SortKey {
  return typeof value === "string" && value in SORTS;
}

/**
 * Game scores are whole numbers, so equal crew scores happen: ties fall back
 * to crew score, win rate, games played and name, so the table and the awards
 * always agree on who's first and last.
 */
export function sortStandings(standings: Standing[], sort: SortKey): Standing[] {
  const value = SORTS[sort].value;
  return [...standings].sort(
    (a, b) =>
      Number(b.games > 0) - Number(a.games > 0) ||
      value(b) - value(a) ||
      (b.score ?? 0) - (a.score ?? 0) ||
      (b.winRate ?? 0) - (a.winRate ?? 0) ||
      b.games - a.games ||
      a.member.gameName.localeCompare(b.member.gameName),
  );
}

export interface Pair {
  a: CrewMember;
  b: CrewMember;
  games: number;
  /** Together: wins as a team. Against: wins for `a`. */
  wins: number;
}

export interface Award {
  key: string;
  title: string;
  tone: "good" | "bad";
  member: CrewMember;
  value: string;
}

export interface CrewReport {
  standings: Standing[];
  games: GameView[];
  awards: Award[];
  bestDuo: Pair | null;
  worstDuo: Pair | null;
  rivalries: Pair[];
  /** Every member pair that shared a team, unfiltered (the duo grid needs the empty cells too). */
  allTogether: Pair[];
  /** Every member pair that faced each other, unfiltered. `wins` counts wins for `a`. */
  allAgainst: Pair[];
}

function pairKey(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function crewReport(crew: Crew): CrewReport {
  const games = [...crew.games]
    .sort((a, b) => b.playedAt - a.playedAt || (b.riotGameId ?? 0) - (a.riotGameId ?? 0))
    .map(viewGame);
  const byPuuid = new Map(crew.members.map((m) => [m.puuid, m]));

  const unordered: Standing[] = crew.members.map((member) => {
    const rows = games.flatMap(({ game, scores, mvp, ace }) => {
      const i = game.players.findIndex((p) => p.member === member.puuid);
      if (i === -1) return [];
      const p = game.players[i];
      const minutes = Math.max(1, game.durationSeconds / 60);
      const teamKills = game.players.filter((x) => x.team === p.team).reduce((s, x) => s + x.kills, 0);
      return [{ p, minutes, score: scores[i], mvp: i === mvp, ace: i === ace, teamKills }];
    });
    const n = rows.length;
    const wins = rows.filter((r) => r.p.win).length;
    const kills = average(rows.map((r) => r.p.kills));
    const deaths = average(rows.map((r) => r.p.deaths));
    const assists = average(rows.map((r) => r.p.assists));
    const champions = new Map<string, number>();
    for (const r of rows) champions.set(r.p.champion, (champions.get(r.p.champion) ?? 0) + 1);

    return {
      member,
      rank: null,
      games: n,
      wins,
      winRate: n ? wins / n : null,
      score: n ? (rows.reduce((s, r) => s + r.score, 0) + 50 * PRIOR_GAMES) / (n + PRIOR_GAMES) : null,
      kills,
      deaths,
      assists,
      kda: (kills + assists) / Math.max(1, deaths),
      killParticipation: average(rows.map((r) => (r.teamKills ? (r.p.kills + r.p.assists) / r.teamKills : 0))),
      damagePerMinute: average(rows.map((r) => r.p.damage / r.minutes)),
      visionPerMinute: average(rows.map((r) => r.p.vision / r.minutes)),
      csPerMinute: average(rows.map((r) => r.p.cs / r.minutes)),
      mvps: rows.filter((r) => r.mvp).length,
      aces: rows.filter((r) => r.ace).length,
      form: rows.slice(0, 5).map((r) => r.p.win),
      champions: [...champions.entries()]
        .map(([champion, count]) => ({ champion, games: count }))
        .sort((a, b) => b.games - a.games)
        .slice(0, 3),
    };
  });

  const standings = sortStandings(unordered, "score");
  standings.forEach((s, i) => (s.rank = s.games ? i + 1 : null));

  // Duos (same team) and rivalries (opposite teams) between members.
  const together = new Map<string, Pair>();
  const against = new Map<string, Pair>();
  for (const { game } of games) {
    const members = game.players.filter((p) => p.member && byPuuid.has(p.member));
    for (let i = 0; i < members.length; i++) {
      for (let j = i + 1; j < members.length; j++) {
        const [x, y] = [members[i], members[j]];
        const key = pairKey(x.member!, y.member!);
        const [a, b] = key.split("|").map((id) => byPuuid.get(id)!);
        const table = x.team === y.team ? together : against;
        const pair = table.get(key) ?? { a, b, games: 0, wins: 0 };
        pair.games++;
        const aSide = x.member === a.puuid ? x : y;
        if (x.team === y.team ? x.win : aSide.win) pair.wins++;
        table.set(key, pair);
      }
    }
  }
  const duos = [...together.values()].filter((p) => p.games >= 3);
  const rate = (p: Pair) => p.wins / p.games;
  const bestDuo = [...duos].sort((a, b) => rate(b) - rate(a) || b.games - a.games)[0] ?? null;
  const worstDuo =
    duos.length > 1 ? [...duos].sort((a, b) => rate(a) - rate(b) || b.games - a.games)[0] : null;
  // Most-played first; among equals, the most one-sided records.
  const margin = (p: Pair) => Math.abs(2 * p.wins - p.games);
  const rivalries = [...against.values()]
    .filter((p) => p.games >= 2)
    .sort((a, b) => b.games - a.games || margin(b) - margin(a))
    .slice(0, 4);

  return {
    standings,
    games,
    awards: awardsFor(standings),
    bestDuo,
    worstDuo: worstDuo && worstDuo !== bestDuo ? worstDuo : null,
    rivalries,
    allTogether: [...together.values()],
    allAgainst: [...against.values()],
  };
}

/** `standings` must be in table order (see `sortStandings`). */
function awardsFor(standings: Standing[]): Award[] {
  const most = Math.max(0, ...standings.map((s) => s.games));
  const eligible = standings.filter((s) => s.games >= Math.min(MIN_GAMES_FOR_AWARDS, most) && s.games > 0);
  if (!eligible.length) return [];

  // Ties keep table order.
  const pick = (by: (s: Standing) => number, highest: boolean) =>
    [...eligible].sort((a, b) => (highest ? by(b) - by(a) : by(a) - by(b)))[0];

  const top = eligible[0];
  const awards: Award[] = [
    { key: "top", title: "Crew MVP", tone: "good", member: top.member, value: `score ${Math.round(top.score ?? 0)}` },
  ];
  const mvp = pick((s) => s.mvps, true);
  if (mvp.mvps > 0) {
    awards.push({ key: "mvps", title: "Most MVP games", tone: "good", member: mvp.member, value: `${mvp.mvps}× MVP` });
  }
  const dpm = pick((s) => s.damagePerMinute, true);
  awards.push({ key: "damage", title: "Damage dealer", tone: "good", member: dpm.member, value: `${Math.round(dpm.damagePerMinute)} dmg/min` });
  const vision = pick((s) => s.visionPerMinute, true);
  awards.push({ key: "vision", title: "Map control", tone: "good", member: vision.member, value: `${vision.visionPerMinute.toFixed(2)} vision/min` });
  const safe = pick((s) => s.deaths, false);
  awards.push({ key: "safe", title: "Hardest to kill", tone: "good", member: safe.member, value: `${safe.deaths.toFixed(1)} deaths/game` });

  // Results vs play: who won far less (or far more) than their scores suggest.
  const luck = (s: Standing) => 100 * (s.winRate ?? 0) - (s.score ?? 50);
  const record = (s: Standing) => `${s.wins}–${s.games - s.wins} with a score of ${Math.round(s.score ?? 0)}`;
  const unlucky = pick(luck, false);
  if (luck(unlucky) <= -LUCK_GAP) {
    awards.push({ key: "unlucky", title: "Deserved better", tone: "good", member: unlucky.member, value: record(unlucky) });
  }

  if (eligible.length >= 3) {
    const generous = pick((s) => s.deaths, true);
    awards.push({ key: "generous", title: "Most generous", tone: "bad", member: generous.member, value: `${generous.deaths.toFixed(1)} deaths/game` });
    const bottom = eligible[eligible.length - 1];
    awards.push({ key: "bottom", title: "Bottom of the table", tone: "bad", member: bottom.member, value: `score ${Math.round(bottom.score ?? 0)}` });
  }
  const lucky = pick(luck, true);
  if (luck(lucky) >= LUCK_GAP && lucky !== top) {
    awards.push({ key: "lucky", title: "Along for the ride", tone: "bad", member: lucky.member, value: record(lucky) });
  }
  return awards;
}
