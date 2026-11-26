/*
  Summoner's Rift geometry. Timeline positions use game units with the blue
  base (team 100) bottom-left and the red base (team 200) top-right. Work in
  normalised coordinates: u runs left→right, v runs bottom→top, both 0..1.

  Lanes and river sides are physical — top lane is top lane for both teams.
  Only jungle ownership depends on the team, and a jungler's own buffs sit
  on opposite physical sides for each team (blue side's blue buff is top-side,
  red side's is bot-side).
*/

const MIN = { x: -120, y: -120 };
const MAX = { x: 14870, y: 14980 };

export interface MapPoint {
  u: number;
  v: number;
}

export function normalize(x: number, y: number): MapPoint {
  return {
    u: (x - MIN.x) / (MAX.x - MIN.x),
    v: (y - MIN.y) / (MAX.y - MIN.y),
  };
}

/** Rotates a point 180°, swapping the two teams' halves of the map. */
export function mirror({ u, v }: MapPoint): MapPoint {
  return { u: 1 - u, v: 1 - v };
}

/** CSS position on a square minimap image (top-left origin). */
export function toPercent({ u, v }: MapPoint): { left: string; top: string } {
  return { left: `${(u * 100).toFixed(2)}%`, top: `${((1 - v) * 100).toFixed(2)}%` };
}

export type Side = "top" | "bot";
export type Lane = "top" | "mid" | "bot";

export type Zone =
  | "own-base"
  | "enemy-base"
  | "top-lane"
  | "mid-lane"
  | "bot-lane"
  | "top-river"
  | "bot-river"
  | "own-jungle-top"
  | "own-jungle-bot"
  | "enemy-jungle-top"
  | "enemy-jungle-bot";

export const ZONE_LABEL: Record<Zone, string> = {
  "own-base": "your base",
  "enemy-base": "the enemy base",
  "top-lane": "top lane",
  "mid-lane": "mid lane",
  "bot-lane": "bot lane",
  "top-river": "the top-side river",
  "bot-river": "the bot-side river",
  "own-jungle-top": "your top-side jungle",
  "own-jungle-bot": "your bot-side jungle",
  "enemy-jungle-top": "the enemy's top-side jungle",
  "enemy-jungle-bot": "the enemy's bot-side jungle",
};

/** Physical side of the map: top (baron) side is above the mid-lane diagonal. */
function sideOf({ u, v }: MapPoint): Side {
  return v > u ? "top" : "bot";
}

/** Classifies an absolute point for a player on `teamId`. */
export function zoneOf(point: MapPoint, teamId: number): Zone {
  const { u, v } = point;
  const blueBase = u < 0.27 && v < 0.27 && u + v < 0.42;
  const redBase = u > 0.73 && v > 0.73 && u + v > 1.58;
  if (blueBase || redBase) {
    return blueBase === (teamId === 100) ? "own-base" : "enemy-base";
  }

  if (u < 0.13 || v > 0.87) return "top-lane";
  if (v < 0.13 || u > 0.87) return "bot-lane";
  if (Math.abs(u - v) < 0.07) return "mid-lane";

  const side = sideOf(point);
  if (Math.abs(u + v - 1) < 0.08) return side === "top" ? "top-river" : "bot-river";

  const blueHalf = u + v < 1;
  const own = blueHalf === (teamId === 100);
  return `${own ? "own" : "enemy"}-jungle-${side}`;
}

export function laneOf(zone: Zone): Lane | null {
  if (zone === "top-lane") return "top";
  if (zone === "mid-lane") return "mid";
  if (zone === "bot-lane") return "bot";
  return null;
}

export type Buff = "blue" | "red";

/** Physical side of a team's own blue or red buff. */
export function buffSide(buff: Buff, teamId: number): Side {
  const blueTeam = teamId === 100;
  return (buff === "blue") === blueTeam ? "top" : "bot";
}
