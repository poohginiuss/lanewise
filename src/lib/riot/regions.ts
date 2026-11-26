/*
  Riot splits League traffic across platform hosts (summoner, league, mastery)
  and regional hosts (account, match). Each host has its own rate-limit
  budget. PH2 and TH2 no longer resolve — those shards merged into SG2 — but
  their players kept the old tags, so SEA searches try all three.
*/

export type RegionalRoute = "americas" | "asia" | "europe" | "sea";

export interface Region {
  /** URL segment, e.g. `/lol/euw/...`. */
  slug: string;
  /** Platform host prefix, e.g. `euw1.api.riotgames.com`. */
  platform: string;
  /** Regional host for match-v5. */
  regional: RegionalRoute;
  label: string;
  short: string;
  /** Tag assumed when a search omits `#TAG`. */
  defaultTag: string;
  /** Tags worth trying for a name-only search, default first. */
  commonTags: string[];
}

const region = (
  slug: string,
  platform: string,
  regional: RegionalRoute,
  label: string,
  short: string,
  tags: string[],
): Region => ({ slug, platform, regional, label, short, defaultTag: tags[0], commonTags: tags });

export const REGIONS: Region[] = [
  region("kr", "kr", "asia", "Korea", "KR", ["KR1", "KR"]),
  region("na", "na1", "americas", "North America", "NA", ["NA1", "NA"]),
  region("euw", "euw1", "europe", "Europe West", "EUW", ["EUW", "EUW1"]),
  region("eune", "eun1", "europe", "Europe Nordic & East", "EUNE", ["EUNE", "EUN1"]),
  region("sea", "sg2", "sea", "Southeast Asia", "SEA", ["SG2", "TH2", "PH2"]),
  region("vn", "vn2", "sea", "Vietnam", "VN", ["VN2"]),
  region("tw", "tw2", "sea", "Taiwan", "TW", ["TW2"]),
  region("jp", "jp1", "asia", "Japan", "JP", ["JP1"]),
  region("oce", "oc1", "sea", "Oceania", "OCE", ["OCE", "OC1"]),
  region("br", "br1", "americas", "Brazil", "BR", ["BR1"]),
  region("lan", "la1", "americas", "Latin America North", "LAN", ["LAN"]),
  region("las", "la2", "americas", "Latin America South", "LAS", ["LAS"]),
  region("tr", "tr1", "europe", "Türkiye", "TR", ["TR1"]),
  region("me", "me1", "europe", "Middle East", "ME", ["ME1"]),
  region("ru", "ru", "europe", "Russia", "RU", ["RU1", "RU"]),
];

export const DEFAULT_REGION = REGIONS[0];

export function getRegion(slug: string): Region | undefined {
  return REGIONS.find((r) => r.slug === slug.toLowerCase());
}

/** Merged shards whose old ids still turn up in match ids and file names. */
const MERGED_PLATFORMS: Record<string, string> = { ph2: "sg2", th2: "sg2" };

/** A platform id such as `SG2` or `euw1` → its region. */
export function regionOfPlatform(platform: string): Region | undefined {
  const id = platform.toLowerCase();
  return REGIONS.find((r) => r.platform === (MERGED_PLATFORMS[id] ?? id));
}

/** Match ids start with the platform, e.g. `EUW1_7234…` → Europe West. */
export function regionOfMatch(matchId: string): Region | undefined {
  return regionOfPlatform(matchId.split("_")[0] ?? "");
}

/** Account lookups are global; SEA has no account cluster, so use Asia's. */
export function accountRoute(region: Region): Exclude<RegionalRoute, "sea"> {
  return region.regional === "sea" ? "asia" : region.regional;
}
