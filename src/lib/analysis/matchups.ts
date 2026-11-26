import { findPlayer, type Match } from "@/lib/lol/model";
import type { LaneGame } from "./lane";

/* -------------------------------------------------------------------------- */
/* Lane matchups                                                               */
/* -------------------------------------------------------------------------- */

export interface MatchupRow {
  /** The enemy champion in your role. */
  championId: number;
  games: number;
  wins: number;
  winRate: number;
  /** Average CS@10 difference in those games (you − them). */
  csAt10: number | null;
  /** Games where you ended laning 20%+ ahead / they did. */
  laneWins: number;
  laneLosses: number;
}

export function analyzeMatchups(games: LaneGame[]): MatchupRow[] {
  const byChampion = new Map<number, LaneGame[]>();
  for (const game of games) {
    const list = byChampion.get(game.opponentChampionId) ?? [];
    list.push(game);
    byChampion.set(game.opponentChampionId, list);
  }

  return [...byChampion.entries()]
    .map(([championId, list]) => {
      const wins = list.filter((g) => g.win).length;
      const cs = list.flatMap((g) => (g.values.csAt10 ? [g.values.csAt10.you - g.values.csAt10.opponent] : []));
      const lead = list.flatMap((g) => (g.values.leadAt14 ? [g.values.leadAt14] : []));
      return {
        championId,
        games: list.length,
        wins,
        winRate: wins / list.length,
        csAt10: cs.length ? cs.reduce((s, v) => s + v, 0) / cs.length : null,
        laneWins: lead.filter((v) => v.you > 0).length,
        laneLosses: lead.filter((v) => v.opponent > 0).length,
      };
    })
    .sort((a, b) => b.games - a.games || a.winRate - b.winRate);
}

/* -------------------------------------------------------------------------- */
/* Duo partners                                                                */
/* -------------------------------------------------------------------------- */

export interface Partner {
  puuid: string;
  gameName: string;
  tagLine: string;
  games: number;
  wins: number;
}

export interface DuoReport {
  /** Teammates seen in 2+ of your recent games, most frequent first. */
  partners: Partner[];
  /** Your results in games with any repeat teammate, and without one. */
  together: { games: number; wins: number };
  apart: { games: number; wins: number };
}

export function analyzeDuos(matches: Match[], puuid: string): DuoReport {
  const played = matches.filter((m) => !m.remake && findPlayer(m, puuid));
  const seen = new Map<string, Partner>();

  for (const match of played) {
    const me = findPlayer(match, puuid)!;
    for (const mate of match.players) {
      if (mate.teamId !== me.teamId || mate.puuid === puuid) continue;
      const partner = seen.get(mate.puuid) ?? {
        puuid: mate.puuid,
        gameName: mate.gameName,
        tagLine: mate.tagLine,
        games: 0,
        wins: 0,
      };
      partner.games++;
      if (me.win) partner.wins++;
      seen.set(mate.puuid, partner);
    }
  }

  const partners = [...seen.values()].filter((p) => p.games >= 2).sort((a, b) => b.games - a.games);
  const repeat = new Set(partners.map((p) => p.puuid));
  const withPartner = played.filter((m) => {
    const me = findPlayer(m, puuid)!;
    return m.players.some((p) => p.teamId === me.teamId && repeat.has(p.puuid));
  });
  const withoutPartner = played.filter((m) => !withPartner.includes(m));
  const tally = (list: Match[]) => ({
    games: list.length,
    wins: list.filter((m) => findPlayer(m, puuid)!.win).length,
  });

  return { partners, together: tally(withPartner), apart: tally(withoutPartner) };
}
