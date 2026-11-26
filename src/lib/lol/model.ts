import type { MatchDto, ParticipantDto, TimelineDto } from "@/lib/riot/types";

/*
  Compact, app-shaped versions of Riot's match and timeline payloads. These
  are safe to hand to client components.
*/

export const POSITIONS = ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"] as const;
export type Position = (typeof POSITIONS)[number];

export const POSITION_LABEL: Record<Position, string> = {
  TOP: "Top",
  JUNGLE: "Jungle",
  MIDDLE: "Mid",
  BOTTOM: "Bot",
  UTILITY: "Support",
};

export function toPosition(value: string | undefined | null): Position | null {
  return POSITIONS.includes(value as Position) ? (value as Position) : null;
}

/** How matchmaking placed the player, from `selectedRolePreferences`. */
export interface RoleAssignment {
  assigned: Position | null;
  /** `PRIMARY`, `SECONDARY` or `AUTOFILL` as reported by Riot. */
  reason: string;
  preferences: Position[];
}

/** `"UTILITY.AUTOFILL.BOTTOM.MIDDLE.FILL"` → assigned, reason, queued roles. */
export function parseRoleAssignment(raw: string | undefined): RoleAssignment | null {
  if (!raw) return null;
  const [assigned, reason, ...rest] = raw.split(".");
  if (!reason) return null;
  return {
    assigned: toPosition(assigned),
    reason,
    preferences: rest.map(toPosition).filter((p): p is Position => p !== null),
  };
}

export interface Player {
  puuid: string;
  participantId: number;
  teamId: 100 | 200;
  win: boolean;
  gameName: string;
  tagLine: string;
  championId: number;
  level: number;
  position: Position | null;
  role: RoleAssignment | null;
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  gold: number;
  damage: number;
  damageTaken: number;
  vision: number;
  wardsPlaced: number;
  wardsKilled: number;
  controlWards: number;
  items: number[];
  trinket: number;
  spells: [number, number];
  keystone: number | null;
  secondaryStyle: number | null;
  multiKill: number;
  firstBlood: boolean;
  /** Riot's precomputed "challenges"; null where Riot didn't report them. */
  killParticipation: number | null;
  damageShare: number | null;
  csAt10: number | null;
  /** Ahead by 20%+ gold and XP over the lane opponent at 7 / 14 minutes. */
  leadAt7: boolean | null;
  leadAt14: boolean | null;
  maxCsLead: number | null;
  visionPerMinute: number | null;
  soloKills: number | null;
  platesTaken: number | null;
  /** Dragon, Baron and Rift Herald takedowns. */
  objectives: number | null;
}

export interface TeamSummary {
  teamId: 100 | 200;
  win: boolean;
  kills: number;
  bans: number[];
  objectives: Record<"baron" | "dragon" | "horde" | "riftHerald" | "tower" | "atakhan", number>;
}

export interface Match {
  id: string;
  queueId: number;
  patch: string;
  startedAt: number;
  endedAt: number;
  /** Seconds. */
  duration: number;
  /** Ended by early surrender (remake); excluded from analysis. */
  remake: boolean;
  teams: TeamSummary[];
  players: Player[];
}

const challenge = (p: ParticipantDto, key: string): number | null => {
  const value = p.challenges?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

const flag = (p: ParticipantDto, key: string): boolean | null => {
  const value = challenge(p, key);
  return value === null ? null : value > 0;
};

function objectiveTakedowns(p: ParticipantDto): number | null {
  const parts = ["dragonTakedowns", "baronTakedowns", "riftHeraldTakedowns"].map((k) => challenge(p, k));
  return parts.every((v) => v === null) ? null : parts.reduce<number>((sum, v) => sum + (v ?? 0), 0);
}

function toPlayer(p: ParticipantDto): Player {
  const primary = p.perks?.styles?.find((s) => s.description === "primaryStyle");
  const secondary = p.perks?.styles?.find((s) => s.description === "subStyle");
  const laneCs = challenge(p, "laneMinionsFirst10Minutes");
  const jungleCs = challenge(p, "jungleCsBefore10Minutes");

  return {
    puuid: p.puuid,
    participantId: p.participantId,
    teamId: p.teamId,
    win: p.win,
    gameName: p.riotIdGameName,
    tagLine: p.riotIdTagline,
    championId: p.championId,
    level: p.champLevel,
    position: toPosition(p.teamPosition),
    role: parseRoleAssignment(p.selectedRolePreferences),
    kills: p.kills,
    deaths: p.deaths,
    assists: p.assists,
    cs: p.totalMinionsKilled + p.neutralMinionsKilled,
    gold: p.goldEarned,
    damage: p.totalDamageDealtToChampions,
    damageTaken: p.totalDamageTaken,
    vision: p.visionScore,
    wardsPlaced: p.wardsPlaced,
    wardsKilled: p.wardsKilled,
    controlWards: p.detectorWardsPlaced,
    items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5],
    trinket: p.item6,
    spells: [p.summoner1Id, p.summoner2Id],
    keystone: primary?.selections?.[0]?.perk ?? null,
    secondaryStyle: secondary?.style ?? null,
    multiKill: p.largestMultiKill,
    firstBlood: p.firstBloodKill || p.firstBloodAssist,
    killParticipation: challenge(p, "killParticipation"),
    damageShare: challenge(p, "teamDamagePercentage"),
    csAt10:
      laneCs === null && jungleCs === null
        ? null
        : Math.round((laneCs ?? 0) + (jungleCs ?? 0)),
    leadAt7: flag(p, "earlyLaningPhaseGoldExpAdvantage"),
    leadAt14: flag(p, "laningPhaseGoldExpAdvantage"),
    maxCsLead: challenge(p, "maxCsAdvantageOnLaneOpponent"),
    visionPerMinute: challenge(p, "visionScorePerMinute"),
    soloKills: challenge(p, "soloKills"),
    platesTaken: challenge(p, "turretPlatesTaken"),
    objectives: objectiveTakedowns(p),
  };
}

export function toMatch(dto: MatchDto): Match {
  const { info } = dto;
  const players = info.participants.map(toPlayer);

  return {
    id: dto.metadata.matchId,
    queueId: info.queueId,
    patch: info.gameVersion.split(".").slice(0, 2).join("."),
    startedAt: info.gameStartTimestamp ?? info.gameCreation,
    endedAt: info.gameEndTimestamp ?? info.gameCreation + info.gameDuration * 1000,
    duration: info.gameDuration,
    remake: info.participants.some((p) => p.gameEndedInEarlySurrender),
    teams: info.teams.map((t) => ({
      teamId: t.teamId,
      win: t.win,
      kills: players.filter((p) => p.teamId === t.teamId).reduce((sum, p) => sum + p.kills, 0),
      bans: t.bans.map((b) => b.championId).filter((id) => id > 0),
      objectives: {
        baron: t.objectives.baron?.kills ?? 0,
        dragon: t.objectives.dragon?.kills ?? 0,
        horde: t.objectives.horde?.kills ?? 0,
        riftHerald: t.objectives.riftHerald?.kills ?? 0,
        tower: t.objectives.tower?.kills ?? 0,
        atakhan: t.objectives.atakhan?.kills ?? 0,
      },
    })),
    players,
  };
}

export function findPlayer(match: Match, puuid: string): Player | undefined {
  return match.players.find((p) => p.puuid === puuid);
}

/** The enemy who played the same position, if positions were reported. */
export function laneOpponent(match: Match, player: Player): Player | undefined {
  if (!player.position) return undefined;
  return match.players.find(
    (p) => p.teamId !== player.teamId && p.position === player.position,
  );
}

/* -------------------------------------------------------------------------- */
/* Timeline                                                                    */
/* -------------------------------------------------------------------------- */

export interface FrameState {
  x: number;
  y: number;
  gold: number;
  xp: number;
  level: number;
  cs: number;
}

export interface KillEvent {
  /** Milliseconds since game start. */
  t: number;
  /** 0 when executed by a turret or minion. */
  killer: number;
  victim: number;
  assists: number[];
  x: number;
  y: number;
}

export interface MonsterEvent {
  t: number;
  killer: number;
  team: number;
  type: string;
  subType?: string;
}

export interface Frame {
  /** Milliseconds since game start. */
  t: number;
  players: Record<number, FrameState>;
}

export interface Timeline {
  matchId: string;
  /** Roughly one frame a minute, plus a final frame at game end. */
  frames: Frame[];
  kills: KillEvent[];
  monsters: MonsterEvent[];
}

/**
 * The frame nearest `ms`, if one lies within `tolerance`. Since patch 16.1
 * frames aren't exactly 60 s apart, so never index frames by minute.
 */
export function frameNear(timeline: Timeline, ms: number, tolerance = 30_000): Frame | undefined {
  let best: Frame | undefined;
  for (const frame of timeline.frames) {
    if (Math.abs(frame.t - ms) <= tolerance && (!best || Math.abs(frame.t - ms) < Math.abs(best.t - ms))) {
      best = frame;
    }
  }
  return best;
}

export function toTimeline(dto: TimelineDto): Timeline {
  const frames: Frame[] = [];
  const kills: KillEvent[] = [];
  const monsters: MonsterEvent[] = [];

  for (const frame of dto.info.frames) {
    const players: Record<number, FrameState> = {};
    for (const pf of Object.values(frame.participantFrames)) {
      players[pf.participantId] = {
        x: pf.position?.x ?? 0,
        y: pf.position?.y ?? 0,
        gold: pf.totalGold,
        xp: pf.xp,
        level: pf.level,
        cs: pf.minionsKilled + pf.jungleMinionsKilled,
      };
    }
    frames.push({ t: frame.timestamp, players });

    for (const e of frame.events) {
      if (e.type === "CHAMPION_KILL" && e.victimId && e.position) {
        kills.push({
          t: e.timestamp,
          killer: e.killerId ?? 0,
          victim: e.victimId,
          assists: e.assistingParticipantIds ?? [],
          x: e.position.x,
          y: e.position.y,
        });
      } else if (e.type === "ELITE_MONSTER_KILL" && e.monsterType) {
        monsters.push({
          t: e.timestamp,
          killer: e.killerId ?? 0,
          team: e.killerTeamId ?? 0,
          type: e.monsterType,
          subType: e.monsterSubType,
        });
      }
    }
  }

  return { matchId: dto.metadata.matchId, frames, kills, monsters };
}
