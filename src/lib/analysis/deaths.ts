import { findPlayer, type Match, type Timeline } from "@/lib/lol/model";
import { normalize, zoneOf, type MapPoint, type Zone } from "@/lib/lol/map";

/*
  Where and when the player dies, from match timelines. Positions stay on the
  physical map (so lanes stay lanes); zones are labelled for the player's team.
*/

const EARLY_MS = 14 * 60 * 1000;
const MID_MS = 25 * 60 * 1000;

export type Phase = "early" | "mid" | "late";

export interface Death {
  matchId: string;
  /** Milliseconds since game start. */
  t: number;
  phase: Phase;
  point: MapPoint;
  zone: Zone;
  /** Enemies credited with the kill (killer + assists). */
  enemies: number;
  killerChampionId: number | null;
  /** Killed by one champion with no assists: a lost duel or all-in. */
  solo: boolean;
  /** The enemy jungler got the kill or an assist. */
  jungler: boolean;
  win: boolean;
}

export interface ZoneCount {
  zone: Zone;
  deaths: number;
}

export interface DeathReport {
  games: number;
  deaths: Death[];
  perGame: number;
  byPhase: Record<Phase, number>;
  /** Early deaths grouped by zone, most common first. */
  earlyZones: ZoneCount[];
  /** How early deaths happened. */
  early: { total: number; solo: number; jungler: number };
  /** Champions that killed the player most, across all deaths. */
  killers: { championId: number; deaths: number }[];
  /** False when the player jungled, so jungler involvement isn't meaningful. */
  laner: boolean;
}

function phaseOf(t: number): Phase {
  if (t < EARLY_MS) return "early";
  return t < MID_MS ? "mid" : "late";
}

export function analyzeDeaths(
  matches: Match[],
  timelines: Map<string, Timeline>,
  puuid: string,
): DeathReport {
  const deaths: Death[] = [];
  let games = 0;
  let jungleGames = 0;

  for (const match of matches) {
    const timeline = timelines.get(match.id);
    const me = findPlayer(match, puuid);
    if (!timeline || !me || match.remake) continue;
    games++;
    if (me.position === "JUNGLE") jungleGames++;
    const enemyJungler = match.players.find(
      (p) => p.teamId !== me.teamId && p.position === "JUNGLE",
    )?.participantId;

    for (const kill of timeline.kills) {
      if (kill.victim !== me.participantId) continue;
      const point = normalize(kill.x, kill.y);
      const killer = match.players.find((p) => p.participantId === kill.killer);
      deaths.push({
        matchId: match.id,
        t: kill.t,
        phase: phaseOf(kill.t),
        point,
        zone: zoneOf(point, me.teamId),
        enemies: (kill.killer > 0 ? 1 : 0) + kill.assists.length,
        killerChampionId: killer?.championId ?? null,
        solo: kill.killer > 0 && kill.assists.length === 0,
        jungler:
          enemyJungler !== undefined &&
          (kill.killer === enemyJungler || kill.assists.includes(enemyJungler)),
        win: me.win,
      });
    }
  }

  const killerCounts = new Map<number, number>();
  for (const d of deaths) {
    if (d.killerChampionId !== null) {
      killerCounts.set(d.killerChampionId, (killerCounts.get(d.killerChampionId) ?? 0) + 1);
    }
  }

  const byPhase: Record<Phase, number> = { early: 0, mid: 0, late: 0 };
  for (const d of deaths) byPhase[d.phase]++;

  const early = deaths.filter((d) => d.phase === "early");
  const zoneCounts = new Map<Zone, number>();
  for (const d of early) zoneCounts.set(d.zone, (zoneCounts.get(d.zone) ?? 0) + 1);

  return {
    games,
    deaths,
    perGame: games ? deaths.length / games : 0,
    byPhase,
    earlyZones: [...zoneCounts.entries()]
      .map(([zone, count]) => ({ zone, deaths: count }))
      .sort((a, b) => b.deaths - a.deaths),
    early: {
      total: early.length,
      solo: early.filter((d) => d.solo).length,
      jungler: early.filter((d) => d.jungler).length,
    },
    killers: [...killerCounts.entries()]
      .map(([championId, count]) => ({ championId, deaths: count }))
      .sort((a, b) => b.deaths - a.deaths)
      .slice(0, 5),
    laner: jungleGames * 2 < games,
  };
}
