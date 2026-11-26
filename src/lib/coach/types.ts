/*
  Shared types for the matchup coach. Pure: no I/O, no `server-only`, so both
  the server modules and the React components can import from here.

  Three layers make up a matchup page, and the types keep them apart:
    1. Riot facts    — champion kits, cooldowns, Riot's own tips (ChampionDetail)
    2. Your games    — records and builds from match-v5 (Evidence)
    3. AI advice     — the generated plan, every id validated (MatchupPlan)
*/

export type Role = "TOP" | "JUNGLE" | "MIDDLE" | "BOTTOM" | "UTILITY";

export const ROLES: Role[] = ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"];

export const ROLE_LABELS: Record<Role, string> = {
  TOP: "Top",
  JUNGLE: "Jungle",
  MIDDLE: "Mid",
  BOTTOM: "Bot",
  UTILITY: "Support",
};

export type SkillSlot = "Q" | "W" | "E" | "R";

/* -------------------------------------------------------------------------- */
/* Layer 1 — champion kits from Data Dragon                                    */
/* -------------------------------------------------------------------------- */

export interface ChampionSpell {
  slot: Exclude<SkillSlot, never>;
  name: string;
  /** Riot's clean prose. Never the templated `tooltip`, whose vars are dead. */
  description: string;
  /** Parsed from `cooldownBurn`: "26/23.5/21" → [26, 23.5, 21]. */
  cooldowns: number[];
  cooldownBurn: string;
  costBurn: string;
  rangeBurn: string;
  maxrank: number;
  image: string;
}

export interface ChampionDetail {
  key: number;
  id: string;
  name: string;
  title: string;
  tags: string[];
  /** Resource bar: "Mana", "Energy", "None"… */
  partype: string;
  stats: {
    hp: number;
    armor: number;
    spellblock: number;
    attackdamage: number;
    attackrange: number;
    movespeed: number;
  };
  passive: { name: string; text: string; image: string };
  spells: ChampionSpell[];
  /** Riot's own advice. Missing for ~25 newer champions — never render empty. */
  allytips: string[];
  enemytips: string[];
}

/* -------------------------------------------------------------------------- */
/* The catalogue the model must choose from                                    */
/* -------------------------------------------------------------------------- */

/** Why an item is a situational buy, derived from its description and stats. */
export interface ItemFlags {
  antiHeal: boolean;
  armor: boolean;
  mr: boolean;
  tenacity: boolean;
  percentHp: boolean;
  penetration: boolean;
  shield: boolean;
}

export interface CatalogItem {
  id: number;
  name: string;
  gold: number;
  image: string;
  /** Riot's description with HTML stripped: the only place haste/pen/tenacity appear. */
  description: string;
  tags: string[];
  boots: boolean;
  starter: boolean;
  /** Buildable into nothing else: the end of a build path. */
  legendary: boolean;
  flags: ItemFlags;
}

export interface RuneOption {
  id: number;
  name: string;
  image: string;
  shortDesc: string;
  treeId: number;
  /** 0 is the keystone row. */
  slot: number;
}

export interface RuneTreeInfo {
  id: number;
  name: string;
  image: string;
  slots: RuneOption[][];
}

export interface ShardOption {
  id: number;
  name: string;
  image: string;
}

export interface SpellOption {
  key: number;
  id: string;
  name: string;
  image: string;
  description: string;
}

export interface CoachCatalog {
  /** Data Dragon version, e.g. "16.18.1". */
  version: string;
  /** What players call it, e.g. "26.18". Always show this one. */
  patch: string;
  /** Only what is buyable on Summoner's Rift this patch. */
  items: Map<number, CatalogItem>;
  legendary: number[];
  boots: number[];
  starters: number[];
  trees: RuneTreeInfo[];
  runes: Map<number, RuneOption>;
  /** The three live shard rows, in order: offence, flex, defence. */
  shardSlots: ShardOption[][];
  shards: Map<number, ShardOption>;
  /** Summoner spells playable on Summoner's Rift. */
  spells: Map<number, SpellOption>;
  /** The frozen prompt prefix: identical for every request on a patch. */
  staticBlock: string;
}

/* -------------------------------------------------------------------------- */
/* Layer 3 — the generated plan (mirrors MATCHUP_PLAN_SCHEMA exactly)          */
/* -------------------------------------------------------------------------- */

export interface PlanRunes {
  primaryStyle: number;
  keystone: number;
  primary: number[];
  secondaryStyle: number;
  secondary: number[];
  shards: number[];
  note: string;
}

export interface PlanSkillOrder {
  maxOrder: string[];
  firstThree: string[];
  note: string;
}

export interface PlanItem {
  itemId: number;
  why: string;
}

export interface PlanSituational {
  itemId: number;
  trigger: string;
}

export interface PlanThreat {
  slot: SkillSlot | "P";
  rank: number;
  cooldownSeconds: number | null;
  whatItDoes: string;
  howToPunish: string;
}

export type BeatMarker =
  | "level-1"
  | "level-2"
  | "level-3"
  | "level-6"
  | "first-back"
  | "level-9"
  | "11-minutes"
  | "after-lane";

export interface PlanBeat {
  marker: BeatMarker;
  edge: "you" | "them" | "even";
  advice: string;
}

export interface MatchupPlan {
  summonerSpells: number[];
  spellNote: string;
  runes: PlanRunes | null;
  skillOrder: PlanSkillOrder | null;
  startingItems: number[];
  startingNote: string;
  firstBack: { gold: number; itemIds: number[]; note: string };
  coreBuild: PlanItem[];
  situational: PlanSituational[];
  enemyThreat: PlanThreat | null;
  beats: PlanBeat[];
  wavePlan: { earlyWaves: string; afterSix: string; recallWindow: string };
  difficulty: "free" | "even" | "hard" | "very-hard";
  summary: string;
  winCondition: string;
  tips: { title: string; detail: string }[];
  avoid: string[];
  alternative: { when: string; keystone: number | null; summonerSpells: number[]; note: string };
  confidence: "high" | "medium" | "low";
}

export interface PersonalNotes {
  headline: string;
  notes: { source: "your-record" | "your-habits" | "their-habits" | "their-pool"; line: string }[];
  drill: string;
}

/* -------------------------------------------------------------------------- */
/* Layer 2 — what your own games say                                           */
/* -------------------------------------------------------------------------- */

/** A build a player actually ran, read back from match-v5. */
export interface PlayedBuild {
  games: number;
  wins: number;
  spells: number[];
  keystone: number | null;
  items: number[];
}

export interface SideEvidence {
  games: number;
  wins: number;
  /** Null until there are enough games to mean anything. */
  winRate: number | null;
  kda: number;
  deaths: number;
  csPerMinute: number;
  build: PlayedBuild | null;
  /** Their champions in this role, most played first. */
  pool: { key: number; games: number; wins: number }[];
}

export interface MatchupEvidence {
  /** Your record on this champion against this enemy champion. */
  versus: { games: number; wins: number; csDiffAt10: number | null } | null;
  me: SideEvidence | null;
  them: SideEvidence | null;
}
