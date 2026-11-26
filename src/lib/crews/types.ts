import type { ReplayPlayer } from "./replay";

/*
  A crew is a fixed group that plays custom games together. Riot's API
  doesn't expose custom games, so games come from replay files the members
  upload; members are real Riot accounts added through search.
*/

export interface CrewMember {
  /** Encrypted PUUID from account-v1. */
  puuid: string;
  gameName: string;
  tagLine: string;
  icon: number | null;
  level: number | null;
  /** The player's id inside replay files, learned from their first game. */
  replayId?: string;
  addedAt: number;
}

export interface CrewGamePlayer extends ReplayPlayer {
  /** PUUID of the crew member, or null for a guest. */
  member: string | null;
}

export interface CrewGame {
  /** Fingerprint of the game, so the same replay can't be added twice. */
  id: string;
  /** Riot's game id from the replay's file name (`KR-8386011226.rofl`); it only goes up. */
  riotGameId?: number;
  /** When the replay was saved: replays carry no date of their own. */
  playedAt: number;
  durationSeconds: number;
  addedAt: number;
  players: CrewGamePlayer[];
}

export interface Crew {
  id: string;
  name: string;
  region: string;
  createdAt: number;
  members: CrewMember[];
  games: CrewGame[];
}

/** What the browser sends after reading a replay. */
export interface UploadedGame {
  riotGameId?: number;
  playedAt: number;
  durationSeconds: number;
  players: ReplayPlayer[];
}

export const MAX_MEMBERS = 12;
export const MAX_GAMES = 500;
