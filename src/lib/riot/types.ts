/* Riot API payloads — only the fields this app reads. */

export interface AccountDto {
  puuid: string;
  gameName: string;
  tagLine: string;
}

export interface SummonerDto {
  puuid: string;
  profileIconId: number;
  revisionDate: number;
  summonerLevel: number;
}

export interface LeagueEntryDto {
  queueType: "RANKED_SOLO_5x5" | "RANKED_FLEX_SR" | string;
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  hotStreak: boolean;
  veteran: boolean;
  freshBlood: boolean;
  inactive: boolean;
}

export interface LeagueListDto {
  tier: string;
  entries: (Omit<LeagueEntryDto, "queueType" | "tier"> & { puuid: string })[];
}

export interface ParticipantDto {
  puuid: string;
  participantId: number;
  teamId: 100 | 200;
  win: boolean;
  riotIdGameName: string;
  riotIdTagline: string;
  profileIcon: number;
  summonerLevel: number;
  championId: number;
  champLevel: number;
  teamPosition: string;
  positionAssignedByMatchmaking?: string;
  selectedRolePreferences?: string;
  kills: number;
  deaths: number;
  assists: number;
  totalMinionsKilled: number;
  neutralMinionsKilled: number;
  goldEarned: number;
  totalDamageDealtToChampions: number;
  totalDamageTaken: number;
  visionScore: number;
  wardsPlaced: number;
  wardsKilled: number;
  detectorWardsPlaced: number;
  item0: number;
  item1: number;
  item2: number;
  item3: number;
  item4: number;
  item5: number;
  item6: number;
  summoner1Id: number;
  summoner2Id: number;
  largestMultiKill: number;
  firstBloodKill: boolean;
  firstBloodAssist: boolean;
  gameEndedInEarlySurrender: boolean;
  timePlayed: number;
  perks: {
    styles: { description: string; style: number; selections: { perk: number }[] }[];
  };
  challenges?: Partial<Record<string, number>>;
}

export interface TeamDto {
  teamId: 100 | 200;
  win: boolean;
  bans: { championId: number; pickTurn: number }[];
  objectives: Record<string, { first: boolean; kills: number }>;
}

export interface MatchDto {
  metadata: { matchId: string; participants: string[] };
  info: {
    platformId: string;
    gameCreation: number;
    gameStartTimestamp: number;
    gameEndTimestamp: number;
    gameDuration: number;
    gameVersion: string;
    mapId: number;
    queueId: number;
    participants: ParticipantDto[];
    teams: TeamDto[];
  };
}

export interface Position2D {
  x: number;
  y: number;
}

export interface TimelineParticipantFrameDto {
  participantId: number;
  position: Position2D;
  totalGold: number;
  xp: number;
  level: number;
  minionsKilled: number;
  jungleMinionsKilled: number;
}

export interface TimelineEventDto {
  type: string;
  timestamp: number;
  killerId?: number;
  victimId?: number;
  assistingParticipantIds?: number[];
  position?: Position2D;
  monsterType?: string;
  monsterSubType?: string;
  killerTeamId?: number;
}

export interface TimelineDto {
  metadata: { matchId: string; participants: string[] };
  info: {
    frameInterval: number;
    frames: {
      timestamp: number;
      participantFrames: Record<string, TimelineParticipantFrameDto>;
      events: TimelineEventDto[];
    }[];
    participants: { participantId: number; puuid: string }[];
  };
}
