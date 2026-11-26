import { gameBreakdown, PRIOR_GAMES, SCORE_PARTS, sortStandings } from "./ranking";
import type { CrewReport, GameView, Pair, PartKey, Standing } from "./ranking";
import type { Crew, CrewGame, CrewGamePlayer, CrewMember } from "./types";

/*
  Derived history for the crew pages. Replays carry only the end-of-game
  scoreboard — no timeline, no objectives — so everything here is built from
  final rows: order, per-game facts, single-game records, a member's run of
  games, who plays with whom, champion picks, and whether the sides were even.

  Two rules run through the whole file. Lobbies are 4v4 here and 5v5 elsewhere,
  so team sizes are always counted, never assumed. And `playedAt` is when the
  replay file was saved, not when the game was played, so ordering prefers
  Riot's game id, which only goes up.
*/

const TEAMS = [100, 200] as const;
type Team = (typeof TEAMS)[number];

/** Guard against a zero-length replay dividing by nothing (as `ranking` does). */
const minutesOf = (game: CrewGame) => Math.max(1, game.durationSeconds / 60);

const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);
const mean = (values: number[]) => (values.length ? sum(values) / values.length : 0);

/** Thousands separators without an Intl dependency, so server and client agree. */
const grouped = (value: number) => Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const clock = (seconds: number) => {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

const teamOf = (game: CrewGame, team: Team) => game.players.filter((p) => p.team === team);

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

const kdaOf = (kills: number, deaths: number, assists: number) => (kills + assists) / Math.max(1, deaths);

// ---------------------------------------------------------------- ordering

export interface OrderedGame {
  view: GameView;
  index: number;
}

/**
 * Oldest first, numbered 1..n. Riot's game id only goes up, so it is the real
 * clock whenever every game has one; `playedAt` is only the replay's save time
 * and is used as a fallback. The game id closes every comparator, so equal keys
 * can never fall back to insertion order.
 */
export function chronological(games: GameView[]): OrderedGame[] {
  const everyRiotId = games.every((g) => typeof g.game.riotGameId === "number");
  const riotId = (g: GameView) => g.game.riotGameId ?? 0;
  return [...games]
    .sort((a, b) =>
      everyRiotId
        ? riotId(a) - riotId(b) || a.game.id.localeCompare(b.game.id)
        : a.game.playedAt - b.game.playedAt || riotId(a) - riotId(b) || a.game.id.localeCompare(b.game.id),
    )
    .map((view, i) => ({ view, index: i + 1 }));
}

/** Game id → its chronological number, so any list can print "game 3 of 7". */
function indexById(games: GameView[]): Map<string, number> {
  return new Map(chronological(games).map((o) => [o.view.game.id, o.index]));
}

// ------------------------------------------------------------- game facts

export interface GameFacts {
  sizes: Record<Team, number>;
  lobby: number;
  minutes: number;
  kills: Record<Team, number>;
  gold: Record<Team, number>;
  damage: Record<Team, number>;
  vision: Record<Team, number>;
  winner: Team;
  killMargin: number;
  /** The winner's share of all gold earned: the only "lead" a scoreboard can show. */
  goldShare: number;
  closeness: "close" | "clear" | "stomp";
}

/** Gold-share bands. Without a gold graph this is the whole shape of a game. */
const CLOSE_SHARE = 0.52;
const CLEAR_SHARE = 0.56;

export function gameFacts(game: CrewGame): GameFacts {
  const per = <T>(f: (players: CrewGamePlayer[]) => T): Record<Team, T> => ({
    100: f(teamOf(game, 100)),
    200: f(teamOf(game, 200)),
  });

  const sizes = per((players) => players.length);
  const kills = per((players) => sum(players.map((p) => p.kills)));
  const gold = per((players) => sum(players.map((p) => p.gold)));
  const damage = per((players) => sum(players.map((p) => p.damage)));
  const vision = per((players) => sum(players.map((p) => p.vision)));

  // A remade or broken scoreboard can have no winning row; gold decides then.
  const flagged = TEAMS.find((t) => teamOf(game, t).some((p) => p.win));
  const winner: Team = flagged ?? (gold[200] > gold[100] ? 200 : 100);
  const loser: Team = winner === 100 ? 200 : 100;

  const totalGold = gold[100] + gold[200];
  const goldShare = totalGold > 0 ? gold[winner] / totalGold : 0.5;

  return {
    sizes,
    lobby: sizes[100] + sizes[200],
    minutes: minutesOf(game),
    kills,
    gold,
    damage,
    vision,
    winner,
    killMargin: kills[winner] - kills[loser],
    goldShare,
    closeness: goldShare <= CLOSE_SHARE ? "close" : goldShare <= CLEAR_SHARE ? "clear" : "stomp",
  };
}

// -------------------------------------------------------------- game line

export interface GameLine {
  carry: { player: CrewGamePlayer; score: number; damageShare: number; goldShare: number } | null;
  culprit: { player: CrewGamePlayer; deathShare: number } | null;
}

/** Deaths that make one player the story, over and above an even split of them. */
const CULPRIT_DEATHS = 8;
const CULPRIT_EXCESS = 0.12;

/**
 * The one-line reading of a game: who won it, and — only when the scoreboard
 * really says so — who lost it. The carry is the game's MVP, so this agrees
 * with the badge shown everywhere else. The culprit needs both a hard floor of
 * deaths and a share well past an even split of their team's deaths, so a
 * normal game never names anyone.
 */
export function gameLine(view: GameView): GameLine {
  const { game, scores, mvp } = view;

  const carryPlayer = mvp >= 0 ? game.players[mvp] : null;
  const carryTeam = carryPlayer ? teamOf(game, carryPlayer.team) : [];
  const carryDamage = sum(carryTeam.map((p) => p.damage));
  const carryGold = sum(carryTeam.map((p) => p.gold));
  const carry =
    carryPlayer
      ? {
          player: carryPlayer,
          score: scores[mvp],
          damageShare: carryDamage > 0 ? carryPlayer.damage / carryDamage : 0,
          goldShare: carryGold > 0 ? carryPlayer.gold / carryGold : 0,
        }
      : null;

  const losingSide = game.players
    .map((player, i) => ({ player, i }))
    .filter(({ player }) => carryPlayer !== null && player.team !== carryPlayer.team);
  // Most deaths, then the weaker game, then board order: total and stable.
  const worst = [...losingSide].sort(
    (a, b) => b.player.deaths - a.player.deaths || scores[a.i] - scores[b.i] || a.i - b.i,
  )[0];

  const teamDeaths = sum(losingSide.map(({ player }) => player.deaths));
  const teamSize = losingSide.length;
  const deathShare = worst && teamDeaths > 0 ? worst.player.deaths / teamDeaths : 0;
  // An even split is 1/teamSize, whatever the lobby size; the excess is what stands out.
  const overShare = teamSize > 0 ? 1 / teamSize + CULPRIT_EXCESS : 1;
  const culprit =
    worst && worst.player.deaths >= CULPRIT_DEATHS && deathShare >= overShare
      ? { player: worst.player, deathShare }
      : null;

  return { carry, culprit };
}

// ------------------------------------------------------------------ pulse

export interface CrewPulse {
  games: number;
  medianSeconds: number;
  shortestSeconds: number;
  longestSeconds: number;
  killsPerMinute: number;
  goldPerPlayerPerMinute: number;
  closeness: { close: number; clear: number; stomp: number };
  blueWins: number;
  /** Every lobby shape seen, e.g. "4v4" or "4v4 and 5v5". */
  lobbySizes: string;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** "4v4", "4v4 and 5v5", "3v3, 4v4 and 5v5" — English, without an Intl dependency. */
function listed(parts: string[]): string {
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** The crew's habits: how long their games run, how bloody, how one-sided. */
export function crewPulse(games: GameView[]): CrewPulse {
  const facts = games.map((g) => gameFacts(g.game));
  const seconds = games.map((g) => g.game.durationSeconds);
  const minutes = sum(facts.map((f) => f.minutes));
  const playerMinutes = sum(facts.map((f) => f.lobby * f.minutes));

  const shapes = new Map<string, number>();
  for (const f of facts) shapes.set(`${f.sizes[100]}v${f.sizes[200]}`, f.lobby);

  return {
    games: games.length,
    medianSeconds: median(seconds),
    shortestSeconds: seconds.length ? Math.min(...seconds) : 0,
    longestSeconds: seconds.length ? Math.max(...seconds) : 0,
    killsPerMinute: minutes > 0 ? sum(facts.map((f) => f.kills[100] + f.kills[200])) / minutes : 0,
    // Per player, because a 4v4 lobby earns less gold per minute than a 5v5 one.
    goldPerPlayerPerMinute:
      playerMinutes > 0 ? sum(facts.map((f) => f.gold[100] + f.gold[200])) / playerMinutes : 0,
    closeness: {
      close: facts.filter((f) => f.closeness === "close").length,
      clear: facts.filter((f) => f.closeness === "clear").length,
      stomp: facts.filter((f) => f.closeness === "stomp").length,
    },
    blueWins: facts.filter((f) => f.winner === 100).length,
    lobbySizes: listed(
      [...shapes.entries()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).map(([shape]) => shape),
    ),
  };
}

// ---------------------------------------------------------------- records

export interface CrewRecord {
  key: string;
  label: string;
  value: string;
  tone: "good" | "bad";
  player: CrewGamePlayer;
  /** null when a guest set the record. */
  member: CrewMember | null;
  gameId: string;
  gameIndex: number;
  playedAt: number;
}

interface RecordSpec {
  key: string;
  label: string;
  tone: "good" | "bad";
  measure: (player: CrewGamePlayer, score: number, game: CrewGame) => number;
  print: (measure: number) => string;
}

const RECORD_SPECS: RecordSpec[] = [
  { key: "kills", label: "Most kills", tone: "good", measure: (p) => p.kills, print: (v) => `${v} kills` },
  {
    key: "damage",
    label: "Most damage",
    tone: "good",
    measure: (p) => p.damage,
    print: (v) => `${grouped(v)} damage`,
  },
  {
    key: "score",
    label: "Best game score",
    tone: "good",
    measure: (_p, score) => score,
    print: (v) => `score ${v}`,
  },
  { key: "vision", label: "Most vision", tone: "good", measure: (p) => p.vision, print: (v) => `${v} vision score` },
  {
    key: "csPerMinute",
    label: "Best CS per minute",
    tone: "good",
    measure: (p, _score, game) => p.cs / minutesOf(game),
    print: (v) => `${v.toFixed(1)} CS/min`,
  },
  {
    key: "cc",
    label: "Longest crowd control",
    tone: "good",
    measure: (p) => p.ccSeconds,
    print: (v) => `${Math.round(v)}s of crowd control`,
  },
  { key: "deaths", label: "Most deaths", tone: "bad", measure: (p) => p.deaths, print: (v) => `${v} deaths` },
  {
    key: "length",
    label: "Longest game",
    tone: "good",
    // A game-level record: every row in it carries the same value, so the
    // tie-break below hands it to that game's MVP.
    measure: (_p, _score, game) => game.durationSeconds,
    print: (v) => clock(v),
  },
];

/**
 * The single-game high scores. Ties go to the earlier game, then to that game's
 * MVP, then to board order — so the same replay set always prints the same
 * records, whatever order the files were uploaded in. A record of zero is no
 * record at all, so those are dropped.
 */
export function crewRecords(crew: Crew, games: GameView[]): CrewRecord[] {
  const numbers = indexById(games);
  const byPuuid = new Map(crew.members.map((m) => [m.puuid, m]));

  const rows = games.flatMap((view) =>
    view.game.players.map((player, i) => ({
      view,
      player,
      i,
      score: view.scores[i],
      order: numbers.get(view.game.id) ?? 0,
      isMvp: i === view.mvp,
    })),
  );

  return RECORD_SPECS.flatMap((spec): CrewRecord[] => {
    const scored = rows
      .map((row) => ({ ...row, measure: spec.measure(row.player, row.score, row.view.game) }))
      .filter((row) => row.measure > 0);
    const best = [...scored].sort(
      (a, b) => b.measure - a.measure || a.order - b.order || Number(b.isMvp) - Number(a.isMvp) || a.i - b.i,
    )[0];
    if (!best) return [];
    return [
      {
        key: spec.key,
        label: spec.label,
        value: spec.print(best.measure),
        tone: spec.tone,
        player: best.player,
        member: (best.player.member ? byPuuid.get(best.player.member) : null) ?? null,
        gameId: best.view.game.id,
        gameIndex: best.order,
        playedAt: best.view.game.playedAt,
      },
    ];
  });
}

// --------------------------------------------------------- member history

export interface MemberGame {
  /** Position in the crew's whole history. */
  index: number;
  /** Position in this member's own history. */
  ownIndex: number;
  gameId: string;
  playedAt: number;
  champion: string;
  position: string;
  win: boolean;
  score: number;
  kills: number;
  deaths: number;
  assists: number;
  mvp: boolean;
  ace: boolean;
}

export interface MemberChampion {
  champion: string;
  games: number;
  wins: number;
  score: number;
  kda: number;
}

export interface MemberPair {
  other: CrewMember;
  withGames: number;
  withWins: number;
  vsGames: number;
  /** Wins for the member this timeline belongs to. */
  vsWins: number;
}

export interface MemberTimeline {
  member: CrewMember;
  standing: Standing;
  /** Oldest first. */
  games: MemberGame[];
  best: MemberGame | null;
  worst: MemberGame | null;
  parts: { key: PartKey; label: string; weight: number; value: number }[];
  champions: MemberChampion[];
  pairs: MemberPair[];
  /** The run they are on right now, counted back from the newest game. */
  streak: { win: boolean; length: number } | null;
}

export function memberTimeline(crew: Crew, report: CrewReport, puuid: string): MemberTimeline | null {
  const member = crew.members.find((m) => m.puuid === puuid);
  const standing = report.standings.find((s) => s.member.puuid === puuid);
  if (!member || !standing) return null;

  const played = chronological(report.games).flatMap(({ view, index }) => {
    const i = view.game.players.findIndex((p) => p.member === puuid);
    return i === -1 ? [] : [{ view, index, i, player: view.game.players[i] }];
  });

  const games: MemberGame[] = played.map(({ view, index, i, player }, own) => ({
    index,
    ownIndex: own + 1,
    gameId: view.game.id,
    playedAt: view.game.playedAt,
    champion: player.champion,
    position: player.position,
    win: player.win,
    score: view.scores[i],
    kills: player.kills,
    deaths: player.deaths,
    assists: player.assists,
    mvp: i === view.mvp,
    ace: i === view.ace,
  }));

  // Scores are whole numbers, so ties happen: the earlier game keeps the title.
  const byScore = [...games].sort((a, b) => b.score - a.score || a.index - b.index);
  const best = byScore[0] ?? null;
  const worst = byScore.length ? byScore[byScore.length - 1] : null;

  // What the crew score is actually made of: the mean of each ranked part.
  // SCORE_PARTS is the weighting order and is never re-sorted here. Each game
  // is broken down once, not once per part — this runs over the whole history.
  const breakdowns = played.map(({ view, i }) => ({ parts: gameBreakdown(view.game).parts, i }));
  const parts = SCORE_PARTS.map((part) => ({
    key: part.key,
    label: part.label,
    weight: part.weight,
    value: mean(breakdowns.map((b) => b.parts[part.key][b.i])),
  }));

  const champions: MemberChampion[] = [...new Set(games.map((g) => g.champion))]
    .map((champion) => {
      const picks = games.filter((g) => g.champion === champion);
      return {
        champion,
        games: picks.length,
        wins: picks.filter((g) => g.win).length,
        score: mean(picks.map((g) => g.score)),
        // KDA over the whole run of picks, not an average of per-game ratios.
        kda: kdaOf(sum(picks.map((g) => g.kills)), sum(picks.map((g) => g.deaths)), sum(picks.map((g) => g.assists))),
      };
    })
    .sort((a, b) => b.games - a.games || b.score - a.score || a.champion.localeCompare(b.champion));

  const together = new Map(report.allTogether.map((p) => [pairKey(p.a.puuid, p.b.puuid), p]));
  const against = new Map(report.allAgainst.map((p) => [pairKey(p.a.puuid, p.b.puuid), p]));
  // `Pair.wins` on the against map counts wins for `a`, so flip when that is the other player.
  const winsHere = (pair: Pair | undefined) =>
    !pair ? 0 : pair.a.puuid === puuid ? pair.wins : pair.games - pair.wins;

  const pairs: MemberPair[] = crew.members
    .filter((other) => other.puuid !== puuid)
    .map((other) => {
      const key = pairKey(puuid, other.puuid);
      const withPair = together.get(key);
      const vsPair = against.get(key);
      return {
        other,
        withGames: withPair?.games ?? 0,
        withWins: withPair?.wins ?? 0,
        vsGames: vsPair?.games ?? 0,
        vsWins: winsHere(vsPair),
      };
    })
    .filter((p) => p.withGames + p.vsGames > 0)
    .sort(
      (a, b) =>
        b.withGames + b.vsGames - (a.withGames + a.vsGames) ||
        b.withGames - a.withGames ||
        a.other.gameName.localeCompare(b.other.gameName),
    );

  // The run they are on now: walk back from the newest game until the result flips.
  const newestFirst = [...games].reverse();
  const broke = newestFirst.findIndex((g) => g.win !== newestFirst[0]?.win);
  const streak = newestFirst.length
    ? { win: newestFirst[0].win, length: broke === -1 ? newestFirst.length : broke }
    : null;

  return { member, standing, games, best, worst, parts, champions, pairs, streak };
}

// -------------------------------------------------------------- pair grid

export interface GridCell {
  games: number;
  wins: number;
}

export interface PairGrid {
  members: CrewMember[];
  together: GridCell[][];
  /** `against[i][j].wins` counts wins for the ROW member. */
  against: GridCell[][];
  neverTogether: [CrewMember, CrewMember][];
}

/**
 * The full with/against matrix. Rows and columns are fixed in crew-score order
 * so the grid reads the same however the leaderboard above it is sorted, and a
 * cell keeps its meaning when a reader looks twice.
 */
export function pairGrid(crew: Crew, report: CrewReport): PairGrid {
  const members = sortStandings(report.standings, "score").map((s) => s.member);
  const together = new Map(report.allTogether.map((p) => [pairKey(p.a.puuid, p.b.puuid), p]));
  const against = new Map(report.allAgainst.map((p) => [pairKey(p.a.puuid, p.b.puuid), p]));

  const empty = (): GridCell => ({ games: 0, wins: 0 });
  const grid = (fill: (row: CrewMember, col: CrewMember) => GridCell) =>
    members.map((row) => members.map((col) => (row.puuid === col.puuid ? empty() : fill(row, col))));

  const togetherGrid = grid((row, col) => {
    const pair = together.get(pairKey(row.puuid, col.puuid));
    return { games: pair?.games ?? 0, wins: pair?.wins ?? 0 };
  });
  const againstGrid = grid((row, col) => {
    const pair = against.get(pairKey(row.puuid, col.puuid));
    if (!pair) return empty();
    // Stored wins belong to `a`; the grid always reports the row member's wins.
    return { games: pair.games, wins: pair.a.puuid === row.puuid ? pair.wins : pair.games - pair.wins };
  });

  const neverTogether: [CrewMember, CrewMember][] = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      if (togetherGrid[i][j].games === 0) neverTogether.push([members[i], members[j]]);
    }
  }

  return { members, together: togetherGrid, against: againstGrid, neverTogether };
}

// --------------------------------------------------------- champion board

export interface ChampionRow {
  champion: string;
  picks: number;
  wins: number;
  score: number;
  kda: number;
  players: { member: CrewMember | null; name: string; games: number }[];
}

/** Every champion the crew has picked, guests included — it is their lobby too. */
export function championBoard(
  crew: Crew,
  games: GameView[],
): { rows: ChampionRow[]; distinct: number; onceOnly: number; shared: number } {
  const byPuuid = new Map(crew.members.map((m) => [m.puuid, m]));
  const picks = games.flatMap((view) => view.game.players.map((player, i) => ({ player, score: view.scores[i] })));

  const rows: ChampionRow[] = [...new Set(picks.map((p) => p.player.champion))]
    .map((champion) => {
      const rowPicks = picks.filter((p) => p.player.champion === champion);
      const seats = new Map<string, { member: CrewMember | null; name: string; games: number }>();
      for (const { player } of rowPicks) {
        const member = (player.member ? byPuuid.get(player.member) : null) ?? null;
        // Guests have no puuid, so their Riot id is the only identity we have.
        const id = player.member ?? `guest:${player.gameName}#${player.tagLine}`;
        const seat = seats.get(id) ?? { member, name: member?.gameName ?? player.gameName, games: 0 };
        seat.games++;
        seats.set(id, seat);
      }
      return {
        champion,
        picks: rowPicks.length,
        wins: rowPicks.filter((p) => p.player.win).length,
        score: mean(rowPicks.map((p) => p.score)),
        kda: kdaOf(
          sum(rowPicks.map((p) => p.player.kills)),
          sum(rowPicks.map((p) => p.player.deaths)),
          sum(rowPicks.map((p) => p.player.assists)),
        ),
        players: [...seats.values()].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name)),
      };
    })
    .sort((a, b) => b.picks - a.picks || b.score - a.score || a.champion.localeCompare(b.champion));

  return {
    rows,
    distinct: rows.length,
    onceOnly: rows.filter((r) => r.picks === 1).length,
    shared: rows.filter((r) => r.players.length > 1).length,
  };
}

// ------------------------------------------------------------ side balance

export interface BalanceRow {
  gameId: string;
  index: number;
  playedAt: number;
  /** Winner's paper strength minus the loser's; negative means an upset. */
  gap: number;
  rated: Record<Team, number>;
  sizes: Record<Team, number>;
  favouriteWon: boolean;
}

export interface BalanceReport {
  /** Judged games only, oldest first. */
  rows: BalanceRow[];
  judged: number;
  favouriteWins: number;
  /** Mean size of the gap, ignoring which way it went. */
  meanGap: number;
  fairest: BalanceRow | null;
  mostLopsided: BalanceRow | null;
}

/** A side needs this many rated players, each with this many other games, to be judged. */
const RATED_PER_SIDE = 2;
const OTHER_GAMES_NEEDED = 3;

/**
 * Were the teams even on paper? A player's strength for a game is the mean of
 * their scores in every OTHER game — leave-one-out, so the game being judged
 * cannot vouch for its own teams — blended towards 50 with the same prior the
 * crew score uses, so two lucky games do not read as strength. Guests have no
 * history here, so they are left out and a side is only rated when enough of
 * its players have one.
 */
export function sideBalance(crew: Crew, games: GameView[]): BalanceReport {
  const numbers = indexById(games);
  const puuids = new Set(crew.members.map((m) => m.puuid));

  // Every member's score per game, gathered once, so leave-one-out is a filter.
  const history = new Map<string, { gameId: string; score: number }[]>();
  for (const view of games) {
    view.game.players.forEach((player, i) => {
      if (!player.member || !puuids.has(player.member)) return;
      const rows = history.get(player.member) ?? [];
      rows.push({ gameId: view.game.id, score: view.scores[i] });
      history.set(player.member, rows);
    });
  }

  const strength = (puuid: string, gameId: string) => {
    const others = (history.get(puuid) ?? []).filter((r) => r.gameId !== gameId);
    if (others.length < OTHER_GAMES_NEEDED) return null;
    return (sum(others.map((r) => r.score)) + 50 * PRIOR_GAMES) / (others.length + PRIOR_GAMES);
  };

  const rows = games.flatMap((view): BalanceRow[] => {
    const facts = gameFacts(view.game);
    const rate = (team: Team) =>
      teamOf(view.game, team)
        .map((p) => (p.member && puuids.has(p.member) ? strength(p.member, view.game.id) : null))
        .filter((s): s is number => s !== null);

    const rated = { 100: rate(100), 200: rate(200) };
    if (rated[100].length < RATED_PER_SIDE || rated[200].length < RATED_PER_SIDE) return [];

    const paper: Record<Team, number> = { 100: mean(rated[100]), 200: mean(rated[200]) };
    const loser: Team = facts.winner === 100 ? 200 : 100;
    const gap = paper[facts.winner] - paper[loser];
    return [
      {
        gameId: view.game.id,
        index: numbers.get(view.game.id) ?? 0,
        playedAt: view.game.playedAt,
        gap,
        rated: paper,
        sizes: facts.sizes,
        favouriteWon: gap > 0,
      },
    ];
  });

  const ordered = [...rows].sort((a, b) => a.index - b.index || a.gameId.localeCompare(b.gameId));
  // Ties go to the earlier game, which `ordered` already puts first.
  const byGap = [...ordered].sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap) || a.index - b.index);

  return {
    rows: ordered,
    judged: ordered.length,
    favouriteWins: ordered.filter((r) => r.favouriteWon).length,
    meanGap: mean(ordered.map((r) => Math.abs(r.gap))),
    fairest: byGap[0] ?? null,
    mostLopsided: byGap.length ? byGap[byGap.length - 1] : null,
  };
}
