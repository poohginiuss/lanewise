import type { ReplayPlayer } from "./replay";

type Scoreline = Pick<ReplayPlayer, "replayId" | "gameName" | "tagLine" | "kills" | "deaths" | "assists">;

/**
 * A game's id: FNV-1a over its length and every player's K/D/A. The same
 * game gets the same id whoever downloaded the replay and whatever the file
 * is called, so the browser can flag a duplicate before the server skips it.
 */
export function gameFingerprint(durationSeconds: number, players: Scoreline[]): string {
  const source = `${durationSeconds}|${players
    .map((p) => `${p.replayId || `${p.gameName}#${p.tagLine}`.toLowerCase()}:${p.kills}/${p.deaths}/${p.assists}`)
    .sort()
    .join(",")}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${durationSeconds.toString(36)}${hash.toString(36)}`;
}
