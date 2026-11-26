/*
  The coach prompt, cut where the cache line falls.

  `buildStaticBlock` is the prefix: the rules, and every id the model is
  allowed to emit. It is identical for every request on a patch, so OpenAI
  serves it from its prompt cache at a tenth of the price — which holds only
  while it stays byte-identical, hence no dates, no counts and a fixed order
  everywhere.

  `buildDynamicBlock` is the tail: two kits and a lane. Nothing in it names a
  player, because the plan it produces is cached under the matchup alone and
  handed to everyone who asks for that matchup.

  Pure: no I/O and no `server-only`, so the prompt can be built and measured
  from a plain script.
*/

import type { CatalogItem, ChampionDetail, CoachCatalog, Role } from "./types";
import { ROLE_LABELS } from "./types";

/** Data Dragon still ships 16.x; the client and every player call that patch 26.x. */
const SEASON_OFFSET = 10;

/**
 * Item text is most of the prefix, and the tail of a long description is
 * flavour the model never needs. A ceiling stops one verbose item — or a
 * future patch that writes essays — from quietly doubling the bill.
 */
const ITEM_TEXT_MAX = 300;

/** The row a shard comes from, in the order a rune page is filled in. */
const SHARD_ROW_LABELS = ["offence", "flex", "defence"];

/** The prefix is built from everything but itself, so a catalogue can hold it. */
type StaticCatalog = Omit<CoachCatalog, "staticBlock">;

export interface MatchupPromptInput {
  /** The champion being coached. */
  me: ChampionDetail;
  them: ChampionDetail;
  role: Role;
  /** Where the player sits, e.g. "Gold". Advice changes with the band. */
  tierBand: string;
  /** The player-facing label from `patchLabel`, never the Data Dragon version. */
  patch: string;
}

/** "16.18.1" becomes "26.18": the only patch string a player should ever see. */
export function patchLabel(ddVersion: string): string {
  const [major, minor] = ddVersion.split(".");
  const season = Number(major);
  // An unparseable version is passed through. A wrong patch number reads as
  // fact, while an odd-looking one reads as the glitch it is.
  if (!Number.isInteger(season) || !minor) return ddVersion;
  return `${season + SEASON_OFFSET}.${minor}`;
}

/** Riot's prose is multi-line; a list the model scans wants one row per thing. */
function oneLine(text: string): string {
  return text.replace(/\n+/g, " · ").replace(/\s+/g, " ").trim();
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  // Prefer a clause boundary, but never drop half the sentence to find one.
  const stop = Math.max(cut.lastIndexOf(" · "), cut.lastIndexOf(" "));
  return `${cut.slice(0, stop > max / 2 ? stop : max).trimEnd()}…`;
}

function itemLine(item: CatalogItem): string {
  return `${item.id} | ${item.name} | ${item.gold}g | ${clip(oneLine(item.description), ITEM_TEXT_MAX)}`;
}

function itemSection(catalog: StaticCatalog, title: string, ids: number[]): string {
  const rows = ids.flatMap((id) => {
    const item = catalog.items.get(id);
    return item ? [itemLine(item)] : [];
  });
  return [title, ...rows].join("\n");
}

/**
 * The cached prefix: every id the model may choose from, as plain text rather
 * than JSON. It is a fraction of the tokens, and a model follows a list of
 * lines more closely than it follows a nested object.
 */
export function buildStaticBlock(catalog: StaticCatalog): string {
  const sections: string[] = [
    [
      `You are a League of Legends laning coach on patch ${catalog.patch}.`,
      "You write one champion-versus-champion plan for a player who is in champion select and has about thirty seconds to read it.",
      "",
      "Rules:",
      "1. Ids only. Every item, rune, shard and summoner spell you name is a numeric id copied from the lists below; an id that is not in them is wrong, even for an item that exists in the game.",
      "2. Never state a damage number. Nothing you are given carries live ability damage, so any figure would be one you invented.",
      "3. State a cooldown only when it appears in the data supplied with the matchup, and only the value for the rank you name.",
      "4. Always fill the alternative line. There is a second way to play every lane, including one you are winning.",
      "5. Every string is one sentence for someone reading in champ select: plain words, no markdown, no lists inside a sentence.",
    ].join("\n"),
  ];

  const runeRows = catalog.trees.flatMap((tree) =>
    tree.slots.flatMap((slot) =>
      slot.map((rune) => `${rune.id} | ${rune.name} | ${tree.name} | ${rune.slot} | ${oneLine(rune.shortDesc)}`),
    ),
  );
  sections.push(
    [
      "RUNES - id | name | tree | slot | effect. Slot 0 is the keystone row; a secondary tree takes two runes from slots 1 to 3 and never a keystone.",
      ...runeRows,
    ].join("\n"),
  );

  const shardRows = catalog.shardSlots.map((row, index) => {
    const options = row.map((shard) => `${shard.id} ${shard.name}`).join(" · ");
    return `row ${index + 1} (${SHARD_ROW_LABELS[index] ?? "row"}): ${options}`;
  });
  sections.push(["STAT SHARDS - one from each row, in this order.", ...shardRows].join("\n"));

  const spellRows = [...catalog.spells.values()].map(
    (spell) => `${spell.key} | ${spell.name} | ${oneLine(spell.description)}`,
  );
  sections.push(
    ["SUMMONER SPELLS - key | name | effect. These are the only ones on Summoner's Rift.", ...spellRows].join("\n"),
  );

  sections.push(itemSection(catalog, "STARTING ITEMS - id | name | gold | what it gives.", catalog.starters));
  sections.push(itemSection(catalog, "BOOTS - id | name | gold | what it gives.", catalog.boots));
  sections.push(
    itemSection(
      catalog,
      "LEGENDARY ITEMS - id | name | gold | what it gives. Every finished item, and the only ids allowed in the core build.",
      catalog.legendary,
    ),
  );

  return sections.join("\n\n");
}

function kitBlock(label: string, champion: ChampionDetail): string {
  const stats = champion.stats;
  const lines = [
    `${label}: ${champion.name}, ${champion.title} — ${champion.tags.join(", ")} · resource ${champion.partype}`,
    `base stats: ${Math.round(stats.hp)} health · ${Math.round(stats.armor)} armor · ${Math.round(stats.spellblock)} magic resist · ${Math.round(stats.attackdamage)} attack damage · ${Math.round(stats.attackrange)} attack range · ${Math.round(stats.movespeed)} move speed`,
    `P | ${champion.passive.name} | ${oneLine(champion.passive.text)}`,
  ];
  for (const spell of champion.spells) {
    lines.push(
      `${spell.slot} | ${spell.name} | cooldown by rank ${spell.cooldownBurn} | cost ${spell.costBurn} | range ${spell.rangeBurn}`,
      `  ${oneLine(spell.description)}`,
    );
  }
  return lines.join("\n");
}

/** "Mid lane" — but a jungler has no lane, and a support shares one. */
function laneOf(role: Role): string {
  if (role === "JUNGLE") return "the jungle";
  if (role === "UTILITY") return "bot lane as support";
  return `${ROLE_LABELS[role]} lane`;
}

function tipBlock(title: string, tips: string[]): string[] {
  // Riot dropped these for ~25 newer champions, and a heading with nothing
  // under it reads as "there is nothing to say", which is not what it means.
  if (!tips.length) return [];
  return [[title, ...tips.map((tip) => `- ${oneLine(tip)}`)].join("\n")];
}

/**
 * The per-request tail. It carries two champions, a role and a tier band and
 * nothing else — no Riot id, puuid, summoner name or match id — because the
 * plan it produces is cached under the matchup and shown to every player who
 * asks for that matchup.
 */
export function buildDynamicBlock(input: MatchupPromptInput): string {
  const { me, them, role, tierBand, patch } = input;
  const lane = laneOf(role);

  const sections: string[] = [
    `MATCHUP — ${me.name} into ${them.name}, ${lane}, patch ${patch}, ${tierBand} players.`,
    kitBlock("YOU PLAY", me),
    kitBlock("AGAINST", them),
    // Riot's two tip lists, each taken from the side that gives the opponent
    // away: what they are told to do, and how they are told to beat you.
    ...tipBlock(`HOW ${them.name.toUpperCase()} IS TOLD TO PLAY:`, them.allytips),
    ...tipBlock(`HOW EVERYONE IS TOLD TO BEAT ${me.name.toUpperCase()}:`, me.enemytips),
    [
      `TASK: write the plan for ${me.name} in ${lane} against ${them.name} on patch ${patch} at ${tierBand}.`,
      "Use only ids from the lists above, pick the one enemy ability that decides this lane as the threat, and copy its cooldown from the line above for the rank you name.",
    ].join("\n"),
  ];

  return sections.join("\n\n");
}
