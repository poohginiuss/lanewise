import "server-only";
import type { ChampionDetail, ChampionSpell, SkillSlot } from "@/lib/coach/types";
import { diskGet, diskSet, memoryGet, memorySet } from "@/lib/riot/cache";
import { getStaticData, stripGameText } from "./ddragon";

/*
  One champion's kit: abilities, cooldowns and Riot's own tips. Data Dragon
  ships these one file per champion, so they are fetched on demand — the four
  bulk files in `ddragon.ts` cover everything else, and pulling all 171 kits at
  boot would cost 171 requests to serve a page that names two champions.

  Cached under the Data Dragon version, so a new patch simply misses the old
  key and nothing has to expire anything.
*/

const CDN = "https://ddragon.leagueoflegends.com";
const MEMORY_TTL_MS = 6 * 60 * 60 * 1000;

/** Data Dragon lists a champion's four abilities in Q, W, E, R order. */
const SLOTS: SkillSlot[] = ["Q", "W", "E", "R"];

interface RawSpell {
  name: string;
  description: string;
  maxrank: number;
  cooldownBurn: string;
  costBurn: string;
  rangeBurn: string;
  image: { full: string };
}

interface RawDetail {
  id: string;
  key: string;
  name: string;
  title: string;
  tags: string[];
  partype: string;
  stats: Record<string, number>;
  passive: { name: string; description: string; image: { full: string } };
  spells: RawSpell[];
  allytips?: string[];
  enemytips?: string[];
}

/** "26/23.5/21/18.5/16" is one cooldown per rank, and the only parsed form. */
function parseCooldowns(burn: string): number[] {
  return burn
    .split("/")
    .map(Number)
    .filter((value) => Number.isFinite(value));
}

function toSpell(raw: RawSpell, slot: SkillSlot, version: string): ChampionSpell {
  return {
    slot,
    name: raw.name,
    description: stripGameText(raw.description),
    cooldowns: parseCooldowns(raw.cooldownBurn),
    cooldownBurn: raw.cooldownBurn,
    costBurn: raw.costBurn,
    rangeBurn: raw.rangeBurn,
    maxrank: raw.maxrank,
    image: `${CDN}/cdn/${version}/img/spell/${raw.image.full}`,
  };
}

function toDetail(raw: RawDetail, version: string): ChampionDetail {
  return {
    key: Number(raw.key),
    id: raw.id,
    name: raw.name,
    title: raw.title,
    tags: raw.tags,
    partype: raw.partype,
    stats: {
      hp: raw.stats.hp,
      armor: raw.stats.armor,
      spellblock: raw.stats.spellblock,
      attackdamage: raw.stats.attackdamage,
      attackrange: raw.stats.attackrange,
      movespeed: raw.stats.movespeed,
    },
    passive: {
      name: raw.passive.name,
      text: stripGameText(raw.passive.description),
      image: `${CDN}/cdn/${version}/img/passive/${raw.passive.image.full}`,
    },
    spells: raw.spells.slice(0, SLOTS.length).map((spell, index) => toSpell(spell, SLOTS[index], version)),
    // Riot dropped these for ~25 newer champions; an empty array reads the same.
    allytips: raw.allytips ?? [],
    enemytips: raw.enemytips ?? [],
  };
}

/**
 * The kit for one champion, by the numeric key match payloads use. Null when
 * no champion has that key; a Data Dragon outage throws, like every other
 * fetcher here, so a page can tell "no such champion" from "try again".
 */
export async function getChampionDetail(key: number): Promise<ChampionDetail | null> {
  const data = await getStaticData();
  const champion = data.champions.get(key);
  if (!champion) return null;

  const cacheKey = `ddragon:${data.version}:champion:${champion.id}`;
  const cached = memoryGet<ChampionDetail>(cacheKey);
  if (cached) return cached;

  const stored = await diskGet<ChampionDetail>(cacheKey);
  if (stored) {
    memorySet(cacheKey, stored, MEMORY_TTL_MS);
    return stored;
  }

  const url = `${CDN}/cdn/${data.version}/data/en_US/champion/${champion.id}.json`;
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Data Dragon ${response.status} for ${url}`);

  const payload = (await response.json()) as { data: Record<string, RawDetail> };
  const raw = payload.data[champion.id];
  if (!raw) return null;

  const detail = toDetail(raw, data.version);
  memorySet(cacheKey, detail, MEMORY_TTL_MS);
  await diskSet(cacheKey, detail);
  return detail;
}
