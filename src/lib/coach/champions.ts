/*
  Champion lookup for the matchup form: free text in, one champion out.

  Players type "mf", "Kai'Sa", "dr mundo" or "MISSFORTUNE", so every match
  folds case, spaces and punctuation away and looks at both the display name
  and the Data Dragon id. The whole page is about whichever champion comes
  back, so a fragment that fits two champions resolves to nothing at all — a
  wrong guess would coach the wrong matchup without ever looking wrong.

  Pure: the Data Dragon snapshot goes in, plain data comes out, so the form
  and its autocomplete can call this from either side of the wire.
*/

import type { ChampionInfo, StaticData } from "@/lib/ddragon";

export interface ChampionOption {
  key: number;
  name: string;
  id: string;
  image: string;
}

/** Lowercase, letters and digits only: "Kai'Sa", "kai sa" and "KAISA" agree. */
function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/*
  Short forms players actually type in champ select. Keys are already
  normalised; values are Data Dragon ids rather than display names, because
  Riot renames champions ("Nunu" became "Nunu & Willump") but keeps the id.
  Only forms with a single obvious owner belong here — anything arguable is
  left to the prefix scan, which refuses to choose.
*/
const ALIASES: Record<string, string> = {
  ali: "Alistar",
  asol: "AurelionSol",
  aurelion: "AurelionSol",
  bel: "Belveth",
  blitz: "Blitzcrank",
  cait: "Caitlyn",
  cass: "Cassiopeia",
  cho: "Chogath",
  donger: "Heimerdinger",
  eve: "Evelynn",
  ez: "Ezreal",
  fiddle: "Fiddlesticks",
  gp: "Gangplank",
  heimer: "Heimerdinger",
  j4: "JarvanIV",
  jarvan4: "JarvanIV",
  kass: "Kassadin",
  kata: "Katarina",
  kench: "TahmKench",
  kha: "Khazix",
  kog: "KogMaw",
  ksante: "KSante",
  lb: "Leblanc",
  lee: "LeeSin",
  malz: "Malzahar",
  mf: "MissFortune",
  morde: "Mordekaiser",
  mumu: "Amumu",
  mundo: "DrMundo",
  naut: "Nautilus",
  noc: "Nocturne",
  nunu: "Nunu",
  nunuandwillump: "Nunu",
  ori: "Orianna",
  panth: "Pantheon",
  rek: "RekSai",
  rengo: "Rengar",
  sej: "Sejuani",
  sera: "Seraphine",
  shyv: "Shyvana",
  sol: "AurelionSol",
  sticks: "Fiddlesticks",
  tahm: "TahmKench",
  tf: "TwistedFate",
  tk: "TahmKench",
  trynd: "Tryndamere",
  veig: "Veigar",
  vel: "Velkoz",
  vlad: "Vladimir",
  voli: "Volibear",
  wukong: "MonkeyKing",
  ww: "Warwick",
  xin: "XinZhao",
  yi: "MasterYi",
  yorick: "Yorick",
};

interface ChampionRow {
  champion: ChampionInfo;
  /** Normalised display name, e.g. "missfortune". */
  name: string;
  /** Normalised Data Dragon id, e.g. "missfortune". */
  id: string;
  aliases: string[];
}

interface ChampionIndex {
  /** Alphabetical by display name; every other result keeps this order. */
  rows: ChampionRow[];
  /** Normalised names and ids, both pointing at their champion. */
  exact: Map<string, ChampionInfo>;
}

function buildIndex(dd: StaticData): ChampionIndex {
  const rows: ChampionRow[] = [...dd.champions.values()]
    .map((champion) => ({
      champion,
      name: normalize(champion.name),
      id: normalize(champion.id),
      aliases: [],
    }))
    .sort((a, b) => a.champion.name.localeCompare(b.champion.name));

  const exact = new Map<string, ChampionInfo>();
  const byId = new Map<string, ChampionRow>();
  for (const row of rows) {
    exact.set(row.name, row.champion);
    exact.set(row.id, row.champion);
    byId.set(row.id, row);
  }

  // Aliases are resolved against the live data, so one for a champion Riot
  // has dropped simply disappears instead of pointing nowhere.
  for (const [alias, id] of Object.entries(ALIASES)) {
    byId.get(normalize(id))?.aliases.push(alias);
  }

  return { rows, exact };
}

/*
  A pure cache: the index is derived from one Data Dragon snapshot, so it is
  keyed by that snapshot and a refreshed one builds a fresh index. Nothing
  here has to survive a hot reload — losing it just rebuilds 173 rows.
*/
const indexes = new WeakMap<StaticData, ChampionIndex>();

function indexOf(dd: StaticData): ChampionIndex {
  const cached = indexes.get(dd);
  if (cached) return cached;

  const index = buildIndex(dd);
  indexes.set(dd, index);
  return index;
}

/** Combobox ranking: exact, then prefix, then substring, then alias. */
function rankOf(row: ChampionRow, query: string): number | null {
  if (row.name === query || row.id === query) return 0;
  if (row.name.startsWith(query) || row.id.startsWith(query)) return 1;
  if (row.name.includes(query) || row.id.includes(query)) return 2;
  if (row.aliases.some((alias) => alias.startsWith(query))) return 3;
  return null;
}

/** Whatever a player typed, or null when it fits no champion or several. */
export function resolveChampion(dd: StaticData, input: string): ChampionInfo | null {
  const query = normalize(input);
  if (!query) return null;

  const index = indexOf(dd);
  const exact = index.exact.get(query);
  if (exact) return exact;

  const aliased = index.rows.find((row) => row.aliases.includes(query));
  if (aliased) return aliased.champion;

  // Two candidates mean the player has not said enough yet: answering with
  // either one would quietly build the page around the wrong champion.
  const prefix = index.rows.filter((row) => row.name.startsWith(query) || row.id.startsWith(query));
  if (prefix.length === 1) return prefix[0].champion;

  const inside = index.rows.filter((row) => row.name.includes(query) || row.id.includes(query));
  return inside.length === 1 ? inside[0].champion : null;
}

/** Ranked matches for the form's autocomplete; alphabetical within a rank. */
export function championSuggestions(dd: StaticData, query: string, limit = 8): ChampionInfo[] {
  const text = normalize(query);
  if (!text || limit <= 0) return [];

  return indexOf(dd)
    .rows.flatMap((row) => {
      const rank = rankOf(row, text);
      return rank === null ? [] : [{ row, rank }];
    })
    // Rows arrive alphabetical and sort is stable, so ties stay alphabetical.
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((hit) => hit.row.champion);
}

/** The whole roster, alphabetical — the option list the client form ships with. */
export function championOptions(dd: StaticData): ChampionOption[] {
  return indexOf(dd).rows.map(({ champion }) => ({
    key: champion.key,
    name: champion.name,
    id: champion.id,
    image: champion.image,
  }));
}
