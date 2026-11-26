/*
  Riot IDs are `GameName#TAG`. URLs use `GameName-TAG` (split on the last dash,
  since tags are alphanumeric and never contain one).
*/

export interface RiotId {
  gameName: string;
  tagLine: string;
}

/** Parses user input like `Faker#KR1`; falls back to `defaultTag` without a `#`. */
export function parseRiotIdInput(input: string, defaultTag: string): RiotId | null {
  const value = input.trim();
  if (!value) return null;

  const hash = value.lastIndexOf("#");
  const gameName = (hash === -1 ? value : value.slice(0, hash)).trim();
  const tagLine = (hash === -1 ? defaultTag : value.slice(hash + 1)).trim();

  if (!gameName || gameName.length > 32 || !/^[\p{L}\p{N}]{2,8}$/u.test(tagLine)) {
    return null;
  }
  return { gameName, tagLine };
}

export function riotIdToSlug({ gameName, tagLine }: RiotId): string {
  return encodeURIComponent(`${gameName}-${tagLine}`);
}

/** Reads the `[riotId]` route param back into its parts. */
export function slugToRiotId(slug: string): RiotId | null {
  let value = slug;
  try {
    value = decodeURIComponent(slug);
  } catch {
    // Keep the raw value; a malformed escape just won't match an account.
  }
  const dash = value.lastIndexOf("-");
  if (dash <= 0 || dash === value.length - 1) return null;
  return { gameName: value.slice(0, dash), tagLine: value.slice(dash + 1) };
}

export function profilePath(regionSlug: string, id: RiotId): string {
  return `/lol/${regionSlug}/${riotIdToSlug(id)}`;
}
