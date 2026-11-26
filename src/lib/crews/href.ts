/*
  The Custom games tab keeps its whole state in the query string: how the
  leaderboard is sorted, which member's history is open, which game is
  expanded, whether the pair grid shows teammates or opponents. That is what
  makes every one of them shareable and keeps the tab working without
  JavaScript — but only if each link preserves the choices it isn't changing.
*/

export interface CrewParams {
  sort?: string;
  member?: string;
  game?: string;
  games?: string;
  pairs?: string;
}

/** The keys in a fixed order, so the same state always spells the same URL. */
const KEYS: (keyof CrewParams)[] = ["sort", "member", "game", "games", "pairs"];

/**
 * `crewHref(current, { member: puuid })` — the current tab URL with one thing
 * changed. Pass an empty string (or null) to drop a key; "?" means default.
 */
export function crewHref(
  current: CrewParams = {},
  patch: Partial<Record<keyof CrewParams, string | null>> = {},
): string {
  const params = new URLSearchParams();
  for (const key of KEYS) {
    const value = key in patch ? patch[key] : current[key];
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "?";
}

/** A link to one game, expanded and scrolled to: `?game=…#game-…`. */
export function gameHref(current: CrewParams | undefined, gameId: string): string {
  return `${crewHref(current, { game: gameId })}#game-${gameId}`;
}

/** A link to one member's history panel. */
export function memberHref(current: CrewParams | undefined, puuid: string): string {
  return `${crewHref(current, { member: puuid })}#member`;
}
