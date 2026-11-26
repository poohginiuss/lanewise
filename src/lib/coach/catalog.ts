import "server-only";
import { getStaticData, type ItemInfo, type StaticData } from "@/lib/ddragon";
import { buildStaticBlock, patchLabel } from "./prompt";
import { CLASSIC_SPELL_KEYS, SHARD_SLOTS } from "./schema";
import type { CatalogItem, CoachCatalog, ItemFlags, RuneOption, ShardOption, SpellOption } from "./types";

/*
  Everything the coach is allowed to name, for one patch.

  Data Dragon ships the whole game, most of which is unreachable on Summoner's
  Rift: arena clones, one-champion items, map-specific shops. A model handed
  that list picks from it, so the catalogue is the narrow set — and the same
  set the answer is checked against afterwards, which is why both sides read
  it from here rather than filtering twice.

  Derivation only, roughly a millisecond, but every request asks for it, so it
  is memoised per Data Dragon version.
*/

/** Summoner's Rift, in `maps` and in a summoner spell's `modes`. */
const RIFT_MAP = "11";
const RIFT_MODE = "CLASSIC";

/**
 * Game modes clone items under six-digit ids that still claim `maps["11"]` —
 * 36 of them, including a 2650g Swiftplay Thornmail. Item ids the Rift shop
 * actually sells are four digits or fewer, so the length is the only honest
 * separator Data Dragon gives us.
 */
const MAX_ID_LENGTH = 4;

/** Nothing dearer than this is on the board at the first wave. */
const STARTER_MAX_GOLD = 500;

/**
 * Boots, the support-quest upgrades and Mejai's end a build path too, so
 * "buys into nothing" alone is not a finished item; the price is what tells a
 * build slot from the rest.
 */
const LEGENDARY_MIN_GOLD = 2000;

/**
 * Anti-heal matches `Wounds`, not "Grievous Wounds": Thornmail, Bramble Vest
 * and Chempunk Chainsword only ever say "apply 40% Wounds", and a healing
 * enemy is exactly when the player must not be handed the wrong item.
 */
const ANTI_HEAL = /\bWounds\b/;
/** Tenacity, penetration, lethality and haste survive only in the prose. */
const TENACITY = /tenacity/i;
const PERCENT_HP = /% *(maximum )?health/i;
const PENETRATION = /lethality|armou?r penetration|magic penetration/i;
const SHIELD = /shield/i;

function isRiftItem(item: ItemInfo): boolean {
  return (
    String(item.id).length <= MAX_ID_LENGTH &&
    item.maps[RIFT_MAP] === true &&
    item.inStore &&
    item.purchasable &&
    !item.requiredChampion &&
    !item.hideFromAll
  );
}

/**
 * Why an item answers an enemy. Riot's `stats` block stopped growing years
 * ago — it carries twelve legacy keys and nothing else — so armor and magic
 * resist come from there and everything newer is read out of the description.
 */
function flagsOf(item: ItemInfo): ItemFlags {
  const text = item.description;
  return {
    antiHeal: ANTI_HEAL.test(text),
    armor: (item.stats.FlatArmorMod ?? 0) > 0,
    // Not the "MagicResist" tag: five of the twenty-two items that actually
    // give magic resist carry it, and Spirit Visage is not one of them.
    mr: (item.stats.FlatSpellBlockMod ?? 0) > 0,
    tenacity: item.tags.includes("Tenacity") || TENACITY.test(text),
    percentHp: PERCENT_HP.test(text),
    penetration: PENETRATION.test(text),
    shield: SHIELD.test(text),
  };
}

function toCatalogItem(item: ItemInfo): CatalogItem {
  const boots = item.tags.includes("Boots");
  return {
    id: item.id,
    name: item.name,
    gold: item.gold,
    image: item.image,
    description: item.description,
    tags: item.tags,
    boots,
    starter: item.gold <= STARTER_MAX_GOLD && item.from.length === 0 && !boots,
    legendary: item.into.length === 0 && item.from.length > 0 && item.gold >= LEGENDARY_MIN_GOLD,
    flags: flagsOf(item),
  };
}

/** Cheapest first: the order a player buys in, and the order they read in. */
function byPrice(a: CatalogItem, b: CatalogItem): number {
  return a.gold - b.gold || a.name.localeCompare(b.name);
}

function ids(items: CatalogItem[], pick: (item: CatalogItem) => boolean): number[] {
  return items.filter(pick).sort(byPrice).map((item) => item.id);
}

function build(data: StaticData): CoachCatalog {
  const items = [...data.items.values()].filter(isRiftItem).map(toCatalogItem);

  const runes = new Map<number, RuneOption>();
  for (const tree of data.runeTrees) {
    for (const slot of tree.slots) {
      for (const rune of slot) runes.set(rune.id, rune);
    }
  }

  // Shards are in no Data Dragon file: the rows are the hardcoded ones and
  // the icons come from `ddragon.ts`, so a row carries only the ids that
  // module knows — one it has never heard of would render as a blank square.
  const shardSlots: ShardOption[][] = SHARD_SLOTS.map((row) =>
    row.flatMap((id) => {
      const shard = data.shards.get(id);
      return shard ? [shard] : [];
    }),
  );
  const shards = new Map<number, ShardOption>();
  for (const row of shardSlots) {
    for (const shard of row) shards.set(shard.id, shard);
  }

  // Both gates matter: `modes` drops a spell Riot takes off the Rift, and the
  // schema's enum is what the model may actually emit, so listing a spell it
  // forbids would only advertise a pick that can never come back.
  const spells = new Map<number, SpellOption>();
  for (const key of CLASSIC_SPELL_KEYS) {
    const spell = data.spells.get(key);
    if (!spell || !spell.modes.includes(RIFT_MODE)) continue;
    spells.set(key, {
      key: spell.key,
      id: spell.id,
      name: spell.name,
      image: spell.image,
      description: spell.description,
    });
  }

  const catalog = {
    version: data.version,
    patch: patchLabel(data.version),
    items: new Map(items.map((item) => [item.id, item])),
    legendary: ids(items, (item) => item.legendary),
    boots: ids(items, (item) => item.boots),
    starters: ids(items, (item) => item.starter),
    trees: data.runeTrees,
    runes,
    shardSlots,
    shards,
    spells,
  };

  // Built once per patch: the prefix is ~42 KB of text that does not change
  // within one, and every cold request sends it verbatim.
  return { ...catalog, staticBlock: buildStaticBlock(catalog) };
}

/*
  Only plain data lives on globalThis, so the catalogue survives a dev hot
  reload while the code that derives it is always the current one.
*/
const store = globalThis as typeof globalThis & {
  __coachCatalog?: { version: string; catalog: CoachCatalog };
};

/**
 * The catalogue for the live patch. Keyed by Data Dragon version, so a new
 * patch rebuilds it and nothing has to be expired; the derivation is cheap
 * and synchronous, so two requests racing on a new patch cost one extra
 * millisecond rather than needing a lock.
 */
export async function getCoachCatalog(): Promise<CoachCatalog> {
  const data = await getStaticData();
  const cached = store.__coachCatalog;
  if (cached?.version === data.version) return cached.catalog;

  const catalog = build(data);
  store.__coachCatalog = { version: data.version, catalog };
  return catalog;
}
