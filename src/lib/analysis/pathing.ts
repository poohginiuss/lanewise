import { findPlayer, frameNear, type Match, type Timeline } from "@/lib/lol/model";
import {
  buffSide,
  laneOf,
  mirror,
  normalize,
  zoneOf,
  type Buff,
  type Lane,
  type MapPoint,
  type Side,
} from "@/lib/lol/map";
import { RIFT_QUEUES } from "@/lib/lol/queues";

/*
  Early jungle habits from timelines: which buff the jungler starts on, where
  they first show up in a lane, and what they take first. Habits are stored
  relative to the jungler's own buffs, so they transfer between blue and red
  side and can be turned into a physical prediction for any game.
*/

/** First lane visit relative to the start: same side, far side, or mid. */
export type GankSide = "near" | "far" | "mid";

export interface JungleGame {
  matchId: string;
  win: boolean;
  championId: number;
  teamId: 100 | 200;
  /**
   * Absolute positions at 1:00, 2:00 and 3:00 — the opening clear. Later
   * samples mostly show recalls and respawns, which read as noise.
   */
  route: MapPoint[];
  startBuff: Buff | null;
  firstLane: { lane: Lane; side: GankSide; t: number } | null;
  firstObjective: { type: string; t: number } | null;
  /** Spent the first camp in the enemy jungle. */
  invaded: boolean;
}

export interface PathingHabits {
  games: JungleGame[];
  startBuff: Record<Buff, number>;
  firstLane: Record<GankSide, number>;
  /** Median minute of the first lane visit. */
  firstLaneMinute: number | null;
  invades: number;
  firstObjective: { type: string; count: number }[];
  /** Most common start, if it happened in most games. */
  favouriteBuff: Buff | null;
  favouriteGank: GankSide | null;
}

const FIRST_LANE_WINDOW = 8.5 * 60 * 1000;

function sideLane(side: Side): Lane {
  return side === "top" ? "top" : "bot";
}

function jungleGame(match: Match, timeline: Timeline, puuid: string): JungleGame | null {
  const me = findPlayer(match, puuid);
  if (!me || me.position !== "JUNGLE") return null;

  const at = (minute: number) => {
    const state = frameNear(timeline, minute * 60_000)?.players[me.participantId];
    return state ? normalize(state.x, state.y) : null;
  };

  // At 1:00 the jungler is waiting on their first camp.
  let startBuff: Buff | null = null;
  let invaded = false;
  for (const minute of [1, 2]) {
    const point = at(minute);
    if (!point) continue;
    const zone = zoneOf(point, me.teamId);
    if (zone.startsWith("enemy-jungle") && minute === 1) invaded = true;
    if (zone === "own-jungle-top" || zone === "own-jungle-bot") {
      const side: Side = zone === "own-jungle-top" ? "top" : "bot";
      startBuff = buffSide("blue", me.teamId) === side ? "blue" : "red";
      break;
    }
  }
  const startSide = startBuff ? buffSide(startBuff, me.teamId) : null;

  // Side lanes count from position samples; mid only from a fight there,
  // since junglers cross the mid lane between camps all the time.
  const candidates: { lane: Lane; t: number }[] = [];
  for (let minute = 2; minute <= 8; minute++) {
    const point = at(minute);
    const lane = point && laneOf(zoneOf(point, me.teamId));
    if (lane && lane !== "mid") candidates.push({ lane, t: minute * 60_000 });
  }
  for (const kill of timeline.kills) {
    if (kill.t > FIRST_LANE_WINDOW) break;
    const involved =
      kill.killer === me.participantId ||
      kill.victim === me.participantId ||
      kill.assists.includes(me.participantId);
    const lane = involved && laneOf(zoneOf(normalize(kill.x, kill.y), me.teamId));
    if (lane) candidates.push({ lane, t: kill.t });
  }
  const first = candidates.sort((a, b) => a.t - b.t)[0];

  const objective = timeline.monsters.find((m) => m.killer === me.participantId);

  return {
    matchId: match.id,
    win: me.win,
    championId: me.championId,
    teamId: me.teamId,
    route: [1, 2, 3].map(at).filter((p): p is MapPoint => p !== null),
    startBuff,
    firstLane: first
      ? {
          lane: first.lane,
          t: first.t,
          side:
            first.lane === "mid"
              ? "mid"
              : startSide && sideLane(startSide) === first.lane
                ? "near"
                : "far",
        }
      : null,
    firstObjective: objective ? { type: objective.type, t: objective.t } : null,
    invaded,
  };
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Games where the player jungled on the Rift, long enough to read a path. */
export function jungleMatches(matches: Match[], puuid: string): Match[] {
  return matches.filter((m) => {
    const me = findPlayer(m, puuid);
    return (
      me?.position === "JUNGLE" && !m.remake && RIFT_QUEUES.has(m.queueId) && m.duration >= 8 * 60
    );
  });
}

export function analyzePathing(
  matches: Match[],
  timelines: Map<string, Timeline>,
  puuid: string,
): PathingHabits {
  const games = matches.flatMap((match) => {
    const timeline = timelines.get(match.id);
    const game = timeline && jungleGame(match, timeline, puuid);
    return game ? [game] : [];
  });

  const startBuff: Record<Buff, number> = { blue: 0, red: 0 };
  const firstLane: Record<GankSide, number> = { near: 0, far: 0, mid: 0 };
  const objectives = new Map<string, number>();
  for (const g of games) {
    if (g.startBuff) startBuff[g.startBuff]++;
    if (g.firstLane) firstLane[g.firstLane.side]++;
    if (g.firstObjective) {
      objectives.set(g.firstObjective.type, (objectives.get(g.firstObjective.type) ?? 0) + 1);
    }
  }

  const favourite = <K extends string>(counts: Record<K, number>): K | null => {
    const total = Object.values<number>(counts).reduce((s, n) => s + n, 0);
    const [key, count] = (Object.entries(counts) as [K, number][]).sort((a, b) => b[1] - a[1])[0];
    return total >= 3 && count / total >= 0.6 ? key : null;
  };

  return {
    games,
    startBuff,
    firstLane,
    firstLaneMinute: median(
      games.flatMap((g) => (g.firstLane ? [g.firstLane.t / 60_000] : [])),
    ),
    invades: games.filter((g) => g.invaded).length,
    firstObjective: [...objectives.entries()]
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count),
    favouriteBuff: favourite(startBuff),
    favouriteGank: favourite(firstLane),
  };
}

export interface PathPrediction {
  /** Physical side the jungler most likely starts on this game. */
  startSide: Side | null;
  /** Lane of the likely first gank this game. */
  firstLane: Lane | null;
  /** Past routes rotated to this game's side, for drawing. */
  routes: MapPoint[][];
}

/** Turns buff-relative habits into a physical forecast for a jungler on `teamId`. */
export function predictPath(habits: PathingHabits, teamId: number): PathPrediction {
  const startSide = habits.favouriteBuff ? buffSide(habits.favouriteBuff, teamId) : null;
  let firstLane: Lane | null = null;
  if (habits.favouriteGank === "mid") firstLane = "mid";
  else if (habits.favouriteGank && startSide) {
    const near = sideLane(startSide);
    firstLane = habits.favouriteGank === "near" ? near : near === "top" ? "bot" : "top";
  }

  return {
    startSide,
    firstLane,
    routes: habits.games.map((g) =>
      g.teamId === teamId ? g.route : g.route.map(mirror),
    ),
  };
}

export const OBJECTIVE_LABEL: Record<string, string> = {
  DRAGON: "Dragon",
  HORDE: "Void Grubs",
  RIFTHERALD: "Rift Herald",
  BARON_NASHOR: "Baron",
  ATAKHAN: "Atakhan",
};
