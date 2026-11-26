import "server-only";
import type { RuneOption, RuneTreeInfo, ShardOption } from "@/lib/coach/types";

/*
  Static game data from Data Dragon. Everything is keyed by numeric id: match
  payloads spell some champion names differently from Data Dragon ids
  (`FiddleSticks` vs `Fiddlesticks`), but the numeric keys always agree.

  Four files cover the whole game except champion kits, which ship one file per
  champion and are fetched lazily in `ddragon-detail.ts`.
*/

const CDN = "https://ddragon.leagueoflegends.com";
const REFRESH_MS = 6 * 60 * 60 * 1000;

/**
 * Stat shards are the one part of a rune page Data Dragon never publishes:
 * they are in no file, so the three live rows are spelled out here. Their
 * icons sit under a single unversioned path.
 */
const SHARDS: { id: number; name: string; file: string }[] = [
  { id: 5008, name: "Adaptive Force", file: "StatModsAdaptiveForceIcon.png" },
  { id: 5005, name: "Attack Speed", file: "StatModsAttackSpeedIcon.png" },
  { id: 5007, name: "Ability Haste", file: "StatModsCDRScalingIcon.png" },
  { id: 5010, name: "Move Speed", file: "StatModsMovementSpeedIcon.png" },
  { id: 5001, name: "Health Scaling", file: "StatModsHealthScalingIcon.png" },
  { id: 5011, name: "Health", file: "StatModsHealthPlusIcon.png" },
  { id: 5013, name: "Tenacity and Slow Resist", file: "StatModsTenacityIcon.png" },
];

/** The handful of entities Riot's text uses; the rest of it is plain ASCII. */
const ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&apos;": "'",
  "&quot;": '"',
};

export interface ChampionInfo {
  id: string;
  key: number;
  name: string;
  tags: string[];
  image: string;
}

export interface NamedAsset {
  name: string;
  image: string;
}

export interface ItemInfo extends NamedAsset {
  id: number;
  /** `gold.total`: what it costs to finish, components included. */
  gold: number;
  /**
   * Markup stripped. Ability haste, lethality, penetration, tenacity and
   * heal/shield power are named nowhere else — `stats` predates them all.
   */
  description: string;
  /** Riot's one-line shop blurb. Often empty. */
  plaintext: string;
  tags: string[];
  /** Components, and what this builds into. Always arrays, never undefined. */
  from: number[];
  into: number[];
  /** Steps in the build path; 1 for a basic item, where Riot omits the field. */
  depth: number;
  purchasable: boolean;
  inStore: boolean;
  /** Set on the few items only one champion may buy. */
  requiredChampion: string | null;
  hideFromAll: boolean;
  /** Map id to whether it is buyable there. "11" is Summoner's Rift. */
  maps: Record<string, boolean>;
  /** Riot's 12 legacy keys only, e.g. `FlatSpellBlockMod` for magic resist. */
  stats: Record<string, number>;
}

export interface SpellInfo extends NamedAsset {
  /** Data Dragon's string id, e.g. "SummonerFlash". */
  id: string;
  key: number;
  description: string;
  /** Queues the spell is enabled for; Summoner's Rift is "CLASSIC". */
  modes: string[];
}

export interface StaticData {
  version: string;
  champions: Map<number, ChampionInfo>;
  items: Map<number, ItemInfo>;
  spells: Map<number, SpellInfo>;
  /** Keystones, minor runes and rune trees, keyed by perk/style id. */
  runes: Map<number, NamedAsset>;
  /** The same runes in pick order: tree, then slot, slot 0 being keystones. */
  runeTrees: RuneTreeInfo[];
  /** Stat shards, keyed by perk id. From no Data Dragon file. */
  shards: Map<number, ShardOption>;
}

interface RawChampion {
  id: string;
  key: string;
  name: string;
  tags: string[];
  image: { full: string };
}
interface RawItem {
  name: string;
  description: string;
  plaintext: string;
  gold: { total: number; purchasable: boolean };
  image: { full: string };
  tags: string[];
  maps: Record<string, boolean>;
  stats: Record<string, number>;
  from?: string[];
  into?: string[];
  depth?: number;
  inStore?: boolean;
  requiredChampion?: string;
  hideFromAll?: boolean;
}
interface RawSpell {
  id: string;
  key: string;
  name: string;
  description: string;
  modes: string[];
  image: { full: string };
}
interface RawRuneTree {
  id: number;
  name: string;
  icon: string;
  slots: { runes: { id: number; name: string; icon: string; shortDesc: string }[] }[];
}

/**
 * Riot writes item and ability text in a private markup language (`<mainText>`,
 * `<stats>`, `<passive>`, `<br>`, `<li>`, colour tags). Nothing renders it as
 * HTML, so every reader — the prompt, the UI — wants prose instead: a stat
 * block on one line joined with " · ", everything else on a line of its own.
 */
export function stripGameText(html: string): string {
  if (!html) return "";
  return html
    .replace(/<stats>([\s\S]*?)<\/stats>/gi, (_match, body: string) => `${body.replace(/<br\s*\/?>/gi, " · ")}\n`)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li>/gi, "\n· ")
    .replace(/<\/(mainText|passive|active|rules|li)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCharCode(Number(code)))
    .replace(/&[a-z]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? entity)
    // Tidy the spacing but keep the newlines: they are the only structure left.
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Data Dragon ${response.status} for ${url}`);
  return (await response.json()) as T;
}

async function load(): Promise<StaticData> {
  const [version] = await getJson<string[]>(`${CDN}/api/versions.json`);
  const base = `${CDN}/cdn/${version}`;

  const [champions, items, spells, runes] = await Promise.all([
    getJson<{ data: Record<string, RawChampion> }>(`${base}/data/en_US/champion.json`),
    getJson<{ data: Record<string, RawItem> }>(`${base}/data/en_US/item.json`),
    getJson<{ data: Record<string, RawSpell> }>(`${base}/data/en_US/summoner.json`),
    getJson<RawRuneTree[]>(`${base}/data/en_US/runesReforged.json`),
  ]);

  const data: StaticData = {
    version,
    champions: new Map(),
    items: new Map(),
    spells: new Map(),
    runes: new Map(),
    runeTrees: [],
    shards: new Map(),
  };

  for (const c of Object.values(champions.data)) {
    data.champions.set(Number(c.key), {
      id: c.id,
      key: Number(c.key),
      name: c.name,
      tags: c.tags,
      image: `${base}/img/champion/${c.image.full}`,
    });
  }
  for (const [id, item] of Object.entries(items.data)) {
    data.items.set(Number(id), {
      id: Number(id),
      name: item.name,
      gold: item.gold.total,
      image: `${base}/img/item/${item.image.full}`,
      description: stripGameText(item.description),
      plaintext: item.plaintext ?? "",
      tags: item.tags ?? [],
      from: (item.from ?? []).map(Number),
      into: (item.into ?? []).map(Number),
      depth: item.depth ?? 1,
      purchasable: item.gold.purchasable,
      // A missing `inStore` means yes, so only an explicit false hides an item.
      inStore: item.inStore !== false,
      requiredChampion: item.requiredChampion ?? null,
      hideFromAll: item.hideFromAll === true,
      maps: item.maps ?? {},
      stats: item.stats ?? {},
    });
  }
  for (const spell of Object.values(spells.data)) {
    data.spells.set(Number(spell.key), {
      id: spell.id,
      key: Number(spell.key),
      name: spell.name,
      image: `${base}/img/spell/${spell.image.full}`,
      description: stripGameText(spell.description),
      modes: spell.modes ?? [],
    });
  }
  for (const tree of runes) {
    const treeImage = `${CDN}/cdn/img/${tree.icon}`;
    data.runes.set(tree.id, { name: tree.name, image: treeImage });

    const slots: RuneOption[][] = [];
    for (const [index, slot] of tree.slots.entries()) {
      const options: RuneOption[] = slot.runes.map((rune) => ({
        id: rune.id,
        name: rune.name,
        image: `${CDN}/cdn/img/${rune.icon}`,
        shortDesc: stripGameText(rune.shortDesc),
        treeId: tree.id,
        slot: index,
      }));
      for (const option of options) {
        data.runes.set(option.id, { name: option.name, image: option.image });
      }
      slots.push(options);
    }
    data.runeTrees.push({ id: tree.id, name: tree.name, image: treeImage, slots });
  }
  for (const shard of SHARDS) {
    data.shards.set(shard.id, {
      id: shard.id,
      name: shard.name,
      image: `${CDN}/cdn/img/perk-images/StatMods/${shard.file}`,
    });
  }
  return data;
}

const store = globalThis as typeof globalThis & {
  __ddragon?: { data: Promise<StaticData>; loadedAt: number };
};

export function getStaticData(): Promise<StaticData> {
  const cached = store.__ddragon;
  if (cached && Date.now() - cached.loadedAt < REFRESH_MS) return cached.data;

  const data = load();
  store.__ddragon = { data, loadedAt: Date.now() };
  // Don't pin a failed load; the next caller retries.
  data.catch(() => {
    if (store.__ddragon?.data === data) store.__ddragon = undefined;
  });
  return data;
}

export function profileIconUrl(version: string, iconId: number): string {
  return `${CDN}/cdn/${version}/img/profileicon/${iconId}.png`;
}

export function minimapUrl(version: string): string {
  return `${CDN}/cdn/${version}/img/map/map11.png`;
}

export function rankCrestUrl(tier: string): string {
  return `https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/${tier.toLowerCase()}.svg`;
}
