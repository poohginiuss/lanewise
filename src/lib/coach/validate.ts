/*
  The gate between the model and the screen.

  A strict JSON schema guarantees the shape of an answer and nothing else. It
  cannot say that item 3033 is still sold on Summoner's Rift, that a keystone
  sits in the tree it was claimed for, or that an array holds three entries
  rather than seven — strict mode has no minItems. So every count, every id
  and every cooldown is re-checked here against the same catalogue the prompt
  was built from.

  This matters more than it looks: an unknown item id renders as a grey box
  and an unknown rune as a blank circle, which reads as a slow image rather
  than a wrong answer, so a hallucinated id ships as a defect nobody reports.

  Two outcomes, never a throw: a plan plus a list of what was removed, or a
  list of reasons for the single repair retry. Sections are dropped whole
  rather than patched — half a rune page is worse than no rune page.

  Pure: no I/O and no `server-only`, so the whole file runs from a script.
*/

import type {
  BeatMarker,
  CatalogItem,
  ChampionDetail,
  ChampionSpell,
  CoachCatalog,
  ItemFlags,
  MatchupPlan,
  PlanBeat,
  PlanItem,
  PlanRunes,
  PlanSituational,
  PlanSkillOrder,
  PlanThreat,
  Role,
  RuneTreeInfo,
  ShardOption,
  SkillSlot,
} from "./types";

export type ValidatedPlan = { plan: MatchupPlan; dropped: string[] } | { failed: string[] };

/** A section either survives or says why it did not; the caller decides. */
type Checked<T> = { value: T } | { reason: string };

/* -------------------------------------------------------------------------- */
/* Reading untrusted JSON                                                      */
/* -------------------------------------------------------------------------- */

const MAX_TITLE = 60;
const MAX_SENTENCE = 240;
const MAX_DETAIL = 400;
/** Anything dearer is not a first back, whatever the model calls it. */
const FIRST_BACK_MAX_GOLD = 4000;
/** Enough reasons for the model to fix the answer, few enough to be read. */
const MAX_REPAIR_REASONS = 8;

const obj = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const int = (value: unknown): number | null => (Number.isInteger(value) ? (value as number) : null);

/**
 * All or nothing, because cardinality is the point: filtering one bad entry
 * out of `[5008, "x", 5001, 5011]` would leave three shards that pass a
 * length check while describing a page the model never chose.
 */
function intList(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  const out: number[] = [];
  for (const entry of value) {
    if (!Number.isInteger(entry)) return null;
    out.push(entry as number);
  }
  return out;
}

/**
 * Provider output is untrusted text: it is rendered as text and never as
 * HTML, so the only job left is length. One runaway sentence otherwise pushes
 * the rest of the card off a phone screen.
 */
function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.find((entry) => entry === value) ?? fallback;
}

function clamp(value: number | null, min: number, max: number): number {
  if (value === null) return min;
  return Math.min(Math.max(value, min), max);
}

/* -------------------------------------------------------------------------- */
/* Rule 12 — invented damage                                                   */
/* -------------------------------------------------------------------------- */

/**
 * No free data source carries live ability damage — Data Dragon's tooltips
 * lost their variables years ago — so any figure in a sentence about damage
 * is one the model made up, and a made-up number is the one mistake a reader
 * cannot catch. It condemns the whole answer rather than the sentence: a plan
 * willing to invent one number has invented others we cannot see.
 */
const INVENTED_DAMAGE = /\b\d{2,4}\s*(\([^)]*\))?\s*(magic |true |physical )?damage\b/i;

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const entry of value) collectStrings(entry, out);
  else if (typeof value === "object" && value !== null) {
    for (const entry of Object.values(value)) collectStrings(entry, out);
  }
}

function inventedDamage(raw: unknown): string[] {
  const strings: string[] = [];
  collectStrings(raw, strings);
  return strings
    .filter((line) => INVENTED_DAMAGE.test(line))
    .map((line) => `a damage number was invented: "${text(line, MAX_TITLE)}"`);
}

/* -------------------------------------------------------------------------- */
/* Rule 1 — summoner spells                                                    */
/* -------------------------------------------------------------------------- */

const SMITE = 11;

/**
 * Two distinct spells the Rift still offers, and Smite exactly when this is a
 * jungle plan: Smite in a lane reads as a plan for a different game, and a
 * jungler without it cannot take a camp.
 */
function readSpells(value: unknown, catalog: CoachCatalog, role: Role): Checked<number[]> {
  const keys = intList(value);
  if (!keys || keys.length !== 2) return { reason: "a plan takes exactly two" };
  if (keys[0] === keys[1]) return { reason: "the same spell twice" };
  const stranger = keys.find((key) => !catalog.spells.has(key));
  if (stranger !== undefined) return { reason: `${stranger} is not a spell on Summoner's Rift` };
  const smite = keys.includes(SMITE);
  if (smite && role !== "JUNGLE") return { reason: "Smite outside the jungle" };
  if (!smite && role === "JUNGLE") return { reason: "a jungle plan has to take Smite" };
  return { value: keys };
}

/* -------------------------------------------------------------------------- */
/* Rules 2-7 — the rune page                                                   */
/* -------------------------------------------------------------------------- */

function runeIn(tree: RuneTreeInfo, id: number): { slot: number } | null {
  for (const row of tree.slots) {
    const rune = row.find((option) => option.id === id);
    if (rune) return rune;
  }
  return null;
}

const isKeystone = (tree: RuneTreeInfo, id: number): boolean =>
  (tree.slots[0] ?? []).some((rune) => rune.id === id);

/**
 * The minor rows of one tree. Runes are counted by row and not by id, because
 * two runes from the same row is the illegal page that a set of ids misses.
 */
function readRuneRow(value: unknown, tree: RuneTreeInfo, count: number): Checked<number[]> {
  const ids = intList(value);
  if (!ids || ids.length !== count) return { reason: `takes exactly ${count} runes` };
  const rows = new Set<number>();
  for (const id of ids) {
    const rune = runeIn(tree, id);
    if (!rune) return { reason: `has ${id}, which is not one of its runes` };
    if (rune.slot === 0) return { reason: `has the keystone ${id} in a minor row` };
    rows.add(rune.slot);
  }
  if (rows.size !== count) return { reason: "takes two runes from the same row" };
  return { value: ids };
}

/**
 * Shards are matched by position, never as a set: 5008 is offered in rows one
 * and two and 5001 in rows two and three, so the same id twice can be a legal
 * page, while an id from the wrong row never is.
 */
function readShards(value: unknown, rows: ShardOption[][]): Checked<number[]> {
  const ids = intList(value);
  if (!ids || ids.length !== rows.length) {
    return { reason: `takes one shard from each of the ${rows.length} rows` };
  }
  for (let index = 0; index < ids.length; index += 1) {
    if (!rows[index].some((shard) => shard.id === ids[index])) {
      return { reason: `shard ${ids[index]} is not offered in row ${index + 1}` };
    }
  }
  return { value: ids };
}

function readRunes(value: unknown, catalog: CoachCatalog): Checked<PlanRunes> {
  const raw = obj(value);
  const primaryStyle = int(raw.primaryStyle);
  const secondaryStyle = int(raw.secondaryStyle);
  if (primaryStyle === null || secondaryStyle === null) return { reason: "no trees were named" };
  if (primaryStyle === secondaryStyle) return { reason: "both trees were the same one" };

  const primaryTree = catalog.trees.find((tree) => tree.id === primaryStyle);
  const secondaryTree = catalog.trees.find((tree) => tree.id === secondaryStyle);
  if (!primaryTree || !secondaryTree) return { reason: "a tree that is not one of the five" };

  // Slot 0 of this tree specifically: existing somewhere is not enough. The
  // row is read from the catalogue rather than counted, because Precision and
  // Sorcery carry four keystones each and any hardcoded three is already wrong.
  const keystone = int(raw.keystone);
  if (keystone === null || !isKeystone(primaryTree, keystone)) {
    return { reason: `the keystone is not in the ${primaryTree.name} keystone row` };
  }

  const primary = readRuneRow(raw.primary, primaryTree, 3);
  if ("reason" in primary) return { reason: `${primaryTree.name} ${primary.reason}` };

  const secondary = readRuneRow(raw.secondary, secondaryTree, 2);
  if ("reason" in secondary) return { reason: `${secondaryTree.name} ${secondary.reason}` };

  const shards = readShards(raw.shards, catalog.shardSlots);
  if ("reason" in shards) return { reason: `the page ${shards.reason}` };

  return {
    value: {
      primaryStyle,
      keystone,
      primary: primary.value,
      secondaryStyle,
      secondary: secondary.value,
      shards: shards.value,
      note: text(raw.note, MAX_SENTENCE),
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Rules 8-9 — items                                                           */
/* -------------------------------------------------------------------------- */

const NOT_ON_RIFT = "not buyable on Summoner's Rift this patch";
const NOT_A_BUILD_SLOT = "not a finished item or a pair of boots";
const NOT_A_START = "too expensive to start with";

/** An id the catalogue never had has no name to give, so the id has to do. */
const itemLabel = (catalog: CoachCatalog, id: number): string => catalog.items.get(id)?.name ?? `Item ${id}`;

const buildSlot = (item: CatalogItem): boolean => item.legendary || item.boots;

/** You leave the fountain with 500-odd gold, so nothing dearer can be a start. */
const START_GOLD = 700;
const startingBuy = (item: CatalogItem): boolean => (item.starter || item.boots) && item.gold <= START_GOLD;

function keepItems(
  value: unknown,
  catalog: CoachCatalog,
  allow: (item: CatalogItem) => boolean,
  wrongSlot: string,
  dropped: string[],
): number[] {
  const kept: number[] = [];
  for (const entry of list(value)) {
    const id = int(entry);
    // The schema types every id as an integer, so a non-number is a broken
    // answer rather than a wrong pick: there is nothing to name in the list.
    if (id === null) continue;
    const item = catalog.items.get(id);
    if (!item) {
      dropped.push(`${itemLabel(catalog, id)} — ${NOT_ON_RIFT}`);
      continue;
    }
    if (!allow(item)) {
      dropped.push(`${item.name} — ${wrongSlot}`);
      continue;
    }
    kept.push(id);
  }
  return kept;
}

/** The array order is the build order, so a repeat is dropped, not merged. */
function readCoreBuild(value: unknown, catalog: CoachCatalog, dropped: string[]): PlanItem[] {
  const build: PlanItem[] = [];
  const bought = new Set<number>();
  for (const entry of list(value)) {
    const row = obj(entry);
    const id = int(row.itemId);
    if (id === null) continue;
    const item = catalog.items.get(id);
    if (!item) {
      dropped.push(`${itemLabel(catalog, id)} — ${NOT_ON_RIFT}`);
      continue;
    }
    if (!buildSlot(item)) {
      dropped.push(`${item.name} — ${NOT_A_BUILD_SLOT}`);
      continue;
    }
    if (bought.has(id)) {
      dropped.push(`${item.name} — already in the build`);
      continue;
    }
    bought.add(id);
    build.push({ itemId: id, why: text(row.why, MAX_SENTENCE) });
  }
  return build;
}

/**
 * What a trigger claims about the enemy, and the flag an item needs to answer
 * it. Written from the trigger side because that is the sentence the reader
 * believes: "they have a lot of crowd control" next to an item with no
 * tenacity is advice that cannot be followed.
 */
const TRIGGERS: { names: RegExp; answered: (flags: ItemFlags) => boolean }[] = [
  {
    names: /\bheal(s|ed|ing)?\b|life ?steal|omnivamp|spell ?vamp|\bsustain\b|drain tank/i,
    answered: (flags) => flags.antiHeal,
  },
  // Not a bare "magic": "when they stack magic resist" asks for penetration,
  // which is the opposite of the item this rule would otherwise demand.
  { names: /\bap\b|ability power|magic damage|\bmages?\b|\bapc\b/i, answered: (flags) => flags.mr },
  {
    names:
      /\bcc\b|crowd control|\bslow(s|ed|ing)?\b|\bstun(s|ned|ning)?\b|\broot(s|ed|ing)?\b|snare|knock ?up|\bcharm\b|\bfear\b|taunt|suppress|immobili[sz]/i,
    answered: (flags) => flags.tenacity,
  },
  {
    names: /\btank(y|s|ing)?\b|\bhealth\b|\bhp\b|juggernaut|bruiser|frontline/i,
    answered: (flags) => flags.percentHp || flags.penetration,
  },
];

function answersTrigger(item: CatalogItem, trigger: string): boolean {
  const named = TRIGGERS.filter((rule) => rule.names.test(trigger));
  // A trigger that names no condition we can read cannot be contradicted.
  if (!named.length) return true;
  // One is enough: Morellonomicon against a mage who heals answers the
  // healing and not the magic damage, and it is still the right buy.
  return named.some((rule) => rule.answered(item.flags));
}

function readSituational(value: unknown, catalog: CoachCatalog, dropped: string[]): PlanSituational[] {
  const swaps: PlanSituational[] = [];
  for (const entry of list(value)) {
    const row = obj(entry);
    const id = int(row.itemId);
    if (id === null) continue;
    const item = catalog.items.get(id);
    if (!item) {
      dropped.push(`${itemLabel(catalog, id)} — ${NOT_ON_RIFT}`);
      continue;
    }
    const trigger = text(row.trigger, MAX_SENTENCE);
    if (!answersTrigger(item, trigger)) {
      dropped.push(`${item.name} — nothing in its trigger is what it answers`);
      continue;
    }
    swaps.push({ itemId: id, trigger });
  }
  return swaps;
}

/* -------------------------------------------------------------------------- */
/* Rule 10 — skill order                                                       */
/* -------------------------------------------------------------------------- */

const BASIC: SkillSlot[] = ["Q", "W", "E"];
const LEVELS = 18;
const MAX_RANK = 5;
/** The ultimate comes on at these levels and at no others. */
const ULTIMATE_LEVELS = [6, 11, 16];

const isBasic = (value: unknown): value is "Q" | "W" | "E" => value === "Q" || value === "W" || value === "E";

function basicLetters(value: unknown, count: number): SkillSlot[] | null {
  const raw = list(value);
  if (raw.length !== count) return null;
  const out: SkillSlot[] = [];
  for (const entry of raw) {
    if (!isBasic(entry)) return null;
    out.push(entry);
  }
  return out;
}

/** Rank r of a basic ability needs champion level 2r-1; the fifth needs nine. */
const canRank = (taken: number, level: number): boolean => taken < MAX_RANK && level >= taken * 2 + 1;

/**
 * All eighteen levels, derived rather than asked for. The model names only
 * the first three points and the max priority, and this fills the rest, so a
 * sequence the game would refuse — six points in Q, an ultimate at level 5 —
 * cannot be expressed at all. The priority is a preference and not a script:
 * where the level cap forbids the preferred ability, the next one takes it.
 */
export function expandSkillOrder(firstThree: readonly string[], maxOrder: readonly string[]): SkillSlot[] {
  const priority: SkillSlot[] = [];
  for (const slot of [...maxOrder, ...BASIC]) {
    if (isBasic(slot) && !priority.includes(slot)) priority.push(slot);
  }

  const points: Record<SkillSlot, number> = { Q: 0, W: 0, E: 0, R: 0 };
  const order: SkillSlot[] = [];
  for (let level = 1; level <= LEVELS; level += 1) {
    if (ULTIMATE_LEVELS.includes(level)) {
      points.R += 1;
      order.push("R");
      continue;
    }
    const asked = level <= BASIC.length ? firstThree[level - 1] : undefined;
    const early = isBasic(asked) && canRank(points[asked], level) ? asked : undefined;
    const slot = early ?? priority.find((option) => canRank(points[option], level));
    // Unreachable: fifteen basic points and three ultimate points fill exactly
    // eighteen levels, so something is always legal.
    if (!slot) break;
    points[slot] += 1;
    order.push(slot);
  }
  return order;
}

function readSkillOrder(value: unknown): Checked<PlanSkillOrder> {
  const raw = obj(value);
  const maxOrder = basicLetters(raw.maxOrder, BASIC.length);
  if (!maxOrder || new Set(maxOrder).size !== BASIC.length) {
    return { reason: "the max order has to be Q, W and E once each" };
  }

  const firstThree = basicLetters(raw.firstThree, BASIC.length);
  if (!firstThree) return { reason: "the first three points have to be Q, W or E — R only exists at level 6" };
  // Rank two of a basic ability needs level three, so the first two points can
  // never go into the same ability.
  if (firstThree[0] === firstThree[1]) {
    return { reason: "the same ability cannot take both of the first two points" };
  }

  return { value: { maxOrder, firstThree, note: text(raw.note, MAX_SENTENCE) } };
}

/* -------------------------------------------------------------------------- */
/* Rule 11 — the enemy's one ability                                           */
/* -------------------------------------------------------------------------- */

const THREAT_SLOTS = ["P", "Q", "W", "E", "R"] as const;
/** Cooldowns are parsed from "26/23.5/21", so a match is exact bar the float. */
const COOLDOWN_TOLERANCE = 0.01;

function cooldownAt(spell: ChampionSpell, rank: number): number | null {
  // A cooldown that does not change with rank ships as a single value rather
  // than the same number five times, and most rosters have several.
  if (spell.cooldowns.length === 1) return spell.cooldowns[0];
  return spell.cooldowns[rank - 1] ?? null;
}

/**
 * A cooldown the reader counts in their head is the most expensive thing on
 * the card to get wrong, and the one claim Data Dragon can settle. A number
 * that is not the one this patch lists for that rank is removed; the prose
 * around it survives, because "wait out her dash" is still true without it.
 */
function readThreat(value: unknown, enemy: ChampionDetail, dropped: string[]): PlanThreat | null {
  const raw = obj(value);
  const slot = THREAT_SLOTS.find((option) => option === raw.slot);
  if (!slot) return null;

  const spell = slot === "P" ? undefined : enemy.spells.find((option) => option.slot === slot);
  if (slot !== "P" && !spell) return null;

  const whatItDoes = text(raw.whatItDoes, MAX_SENTENCE);
  const howToPunish = text(raw.howToPunish, MAX_SENTENCE);
  // A threat card with no sentence in it is an empty box on the page.
  if (!whatItDoes && !howToPunish) return null;

  // A passive has no ranks and no cooldown line to be checked against.
  const rank = spell ? clamp(int(raw.rank), 1, spell.maxrank) : 1;
  const listed = spell ? cooldownAt(spell, rank) : null;
  const claimed =
    typeof raw.cooldownSeconds === "number" && Number.isFinite(raw.cooldownSeconds) ? raw.cooldownSeconds : null;
  const agreed = claimed !== null && listed !== null && Math.abs(claimed - listed) < COOLDOWN_TOLERANCE;
  if (claimed !== null && !agreed) {
    dropped.push(`${enemy.name}'s ${slot} cooldown — ${claimed} seconds is not what this patch lists at rank ${rank}`);
  }

  return { slot, rank, cooldownSeconds: agreed ? listed : null, whatItDoes, howToPunish };
}

/* -------------------------------------------------------------------------- */
/* The rest of the plan                                                        */
/* -------------------------------------------------------------------------- */

const MARKERS: BeatMarker[] = [
  "level-1",
  "level-2",
  "level-3",
  "level-6",
  "first-back",
  "level-9",
  "11-minutes",
  "after-lane",
];
const EDGES: PlanBeat["edge"][] = ["you", "them", "even"];
const DIFFICULTIES: MatchupPlan["difficulty"][] = ["free", "even", "hard", "very-hard"];
const CONFIDENCES: MatchupPlan["confidence"][] = ["high", "medium", "low"];

function readBeats(value: unknown): PlanBeat[] {
  return list(value).flatMap((entry) => {
    const row = obj(entry);
    const marker = MARKERS.find((option) => option === row.marker);
    const edge = EDGES.find((option) => option === row.edge);
    const advice = text(row.advice, MAX_SENTENCE);
    return marker && edge && advice ? [{ marker, edge, advice }] : [];
  });
}

function readTips(value: unknown): { title: string; detail: string }[] {
  return list(value).flatMap((entry) => {
    const row = obj(entry);
    const title = text(row.title, MAX_TITLE);
    const detail = text(row.detail, MAX_DETAIL);
    return title && detail ? [{ title, detail }] : [];
  });
}

/* -------------------------------------------------------------------------- */
/* Rule 14 — could anyone afford this                                          */
/* -------------------------------------------------------------------------- */

/**
 * Everything a laner who is winning has earned by 25 minutes, rounded up on
 * purpose: the penalty is silent, so it has to fire on a build nobody could
 * reach rather than on an ambitious fourth item.
 */
const MINUTE_25_GOLD = 14_000;
/** Tier-two boots, charged when the core build does not name a pair itself. */
const BOOTS_ALLOWANCE = 1100;

/**
 * A build nobody could finish is a soft signal, not an error: a fourth item
 * is honest advice for a game that goes long, and a plan is not worth
 * throwing away over a price. It only lowers the confidence the card shows.
 */
function overBudget(build: PlanItem[], catalog: CoachCatalog): boolean {
  let gold = 0;
  let boots = false;
  for (const entry of build) {
    const item = catalog.items.get(entry.itemId);
    if (!item) continue;
    gold += item.gold;
    boots = boots || item.boots;
  }
  return gold + (boots ? 0 : BOOTS_ALLOWANCE) > MINUTE_25_GOLD;
}

/* -------------------------------------------------------------------------- */
/* The gate                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Checks one generated plan against the patch it claims to describe. The
 * catalogue is the same one the prompt was built from, so an id rejected here
 * is an id the model was never shown.
 *
 * Returns the plan and a human-readable list of what was removed, or the
 * reasons to hand `repairHint` for the one retry. It never throws: a failed
 * check is an ordinary outcome of talking to a model.
 */
export function validatePlan(raw: unknown, catalog: CoachCatalog, enemy: ChampionDetail, role: Role): ValidatedPlan {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { failed: ["the answer was not a JSON object"] };
  }
  const answer = obj(raw);
  const dropped: string[] = [];

  const spells = readSpells(answer.summonerSpells, catalog, role);
  if ("reason" in spells) dropped.push(`Summoner spells — ${spells.reason}`);

  const runes = readRunes(answer.runes, catalog);
  if ("reason" in runes) dropped.push(`Rune page — ${runes.reason}`);

  const startingItems = keepItems(answer.startingItems, catalog, startingBuy, NOT_A_START, dropped);
  const firstBack = obj(answer.firstBack);
  // A first back is usually a component — Sheen, an Alternator, a Dirk — so the
  // only rule here is that the item exists on the Rift.
  const firstBackItems = keepItems(firstBack.itemIds, catalog, () => true, NOT_ON_RIFT, dropped);
  const coreBuild = readCoreBuild(answer.coreBuild, catalog, dropped);
  const situational = readSituational(answer.situational, catalog, dropped);

  const skillOrder = readSkillOrder(answer.skillOrder);
  if ("reason" in skillOrder) dropped.push(`Skill order — ${skillOrder.reason}`);

  const enemyThreat = readThreat(answer.enemyThreat, enemy, dropped);

  const invented = inventedDamage(raw);
  if (invented.length) return { failed: invented };

  // The two halves a reader came for. Prose on its own is a horoscope, so an
  // answer that kept neither is not worth showing at any length.
  if ("reason" in runes && !coreBuild.length) {
    return { failed: ["neither the rune page nor the core build survived checking", ...dropped] };
  }

  const alternative = obj(answer.alternative);
  const alternativeSpells = readSpells(alternative.summonerSpells, catalog, role);
  if ("reason" in alternativeSpells) dropped.push(`Alternative spells — ${alternativeSpells.reason}`);
  const alternativeKeystone = int(alternative.keystone);
  const keystoneKept = alternativeKeystone !== null && catalog.trees.some((tree) => isKeystone(tree, alternativeKeystone));
  if (alternativeKeystone !== null && !keystoneKept) {
    dropped.push(`Alternative keystone — ${alternativeKeystone} is not a keystone this patch`);
  }

  const wavePlan = obj(answer.wavePlan);
  const plan: MatchupPlan = {
    summonerSpells: "value" in spells ? spells.value : [],
    // A note about a pair that was dropped describes nothing.
    spellNote: "value" in spells ? text(answer.spellNote, MAX_SENTENCE) : "",
    runes: "value" in runes ? runes.value : null,
    skillOrder: "value" in skillOrder ? skillOrder.value : null,
    startingItems,
    startingNote: text(answer.startingNote, MAX_SENTENCE),
    firstBack: {
      gold: clamp(int(firstBack.gold), 0, FIRST_BACK_MAX_GOLD),
      itemIds: firstBackItems,
      note: text(firstBack.note, MAX_SENTENCE),
    },
    coreBuild,
    situational,
    enemyThreat,
    beats: readBeats(answer.beats),
    wavePlan: {
      earlyWaves: text(wavePlan.earlyWaves, MAX_DETAIL),
      afterSix: text(wavePlan.afterSix, MAX_DETAIL),
      recallWindow: text(wavePlan.recallWindow, MAX_DETAIL),
    },
    difficulty: pick(answer.difficulty, DIFFICULTIES, "even"),
    summary: text(answer.summary, MAX_SENTENCE),
    winCondition: text(answer.winCondition, MAX_SENTENCE),
    tips: readTips(answer.tips),
    avoid: list(answer.avoid)
      .map((entry) => text(entry, MAX_SENTENCE))
      .filter((entry) => entry.length > 0),
    alternative: {
      when: text(alternative.when, MAX_SENTENCE),
      keystone: keystoneKept ? alternativeKeystone : null,
      summonerSpells: "value" in alternativeSpells ? alternativeSpells.value : [],
      note: text(alternative.note, MAX_SENTENCE),
    },
    // Only ever downgraded: the model's own doubt is kept, never overruled.
    confidence: overBudget(coreBuild, catalog) ? "low" : pick(answer.confidence, CONFIDENCES, "medium"),
  };

  return { plan, dropped };
}

/**
 * The tail of the one repair retry. It quotes what failed and adds no new
 * rules: the prompt already carries them, and a second set of instructions is
 * how a retry becomes a different answer to a different question.
 */
export function repairHint(failed: string[]): string {
  const reasons = failed.slice(0, MAX_REPAIR_REASONS).map((reason) => `- ${reason}`);
  return [
    "Your previous answer was rejected:",
    ...(reasons.length ? reasons : ["- it did not check out against this patch"]),
    "Write the whole plan again with those fixed. Every id must be copied from the lists above, and no sentence may contain a damage number.",
  ].join("\n");
}
