/*
  The contract with OpenAI. Strict structured outputs guarantee the SHAPE of
  the answer; they cannot check that an item or rune exists, so every id is
  re-checked against Data Dragon in `validate.ts` before anything renders.

  Strict mode rules this schema obeys:
    - every property appears in `required` (optional = a "null" union instead)
    - `additionalProperties: false` on every object
    - no minItems/maxItems/pattern/minimum — cardinality lives in validate.ts
  Budget: 54 properties (max 100), depth 4 (max 5), ~85 enum values (max 500).

  Property order matters: keys are emitted in schema order, so the model
  commits to the mechanical build before it writes prose, and a truncated
  answer still carries a usable one.
*/

/** Pinned: model ids change and every code sample on the web names a dead one. */
export const COACH_MODEL = "gpt-5.6-terra";
/** Cheap tier: personal notes, and the fallback when the coach model is busy. */
export const NOTES_MODEL = "gpt-5.6-luna";

/** Bump on any change to the prompt text, the schema, the model or the catalogue. */
export const PROMPT_VERSION = 1;

/** Summoner spells playable on Summoner's Rift (summoner.json, modes CLASSIC). */
export const CLASSIC_SPELL_KEYS = [1, 3, 4, 6, 7, 11, 12, 14, 21];

/** The five rune trees. */
export const RUNE_STYLES = [8000, 8100, 8200, 8300, 8400];

/** The three live stat-shard rows: offence, flex, defence. */
export const SHARD_SLOTS: number[][] = [
  [5008, 5005, 5007],
  [5008, 5010, 5001],
  [5011, 5013, 5001],
];

export const SHARD_IDS = [...new Set(SHARD_SLOTS.flat())];

export const MATCHUP_PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "summonerSpells",
    "spellNote",
    "runes",
    "skillOrder",
    "startingItems",
    "startingNote",
    "firstBack",
    "coreBuild",
    "situational",
    "enemyThreat",
    "beats",
    "wavePlan",
    "difficulty",
    "summary",
    "winCondition",
    "tips",
    "avoid",
    "alternative",
    "confidence",
  ],
  properties: {
    summonerSpells: {
      type: "array",
      items: { type: "integer", enum: CLASSIC_SPELL_KEYS },
      description: "Exactly 2 distinct summoner spell keys. Smite (11) only when the role is JUNGLE.",
    },
    spellNote: { type: "string", description: "One sentence on why this pair beats this enemy." },

    runes: {
      type: "object",
      additionalProperties: false,
      required: ["primaryStyle", "keystone", "primary", "secondaryStyle", "secondary", "shards", "note"],
      properties: {
        primaryStyle: { type: "integer", enum: RUNE_STYLES },
        keystone: { type: "integer", description: "A keystone from slot 0 of primaryStyle." },
        primary: {
          type: "array",
          items: { type: "integer" },
          description: "Exactly 3 perk ids, one from each of slots 1, 2 and 3 of the primary tree.",
        },
        secondaryStyle: { type: "integer", enum: RUNE_STYLES },
        secondary: {
          type: "array",
          items: { type: "integer" },
          description: "Exactly 2 perk ids from two different slots (1-3) of the secondary tree. Never a keystone.",
        },
        shards: {
          type: "array",
          items: { type: "integer", enum: SHARD_IDS },
          description: "Exactly 3 shards: one from [5008,5005,5007], then [5008,5010,5001], then [5011,5013,5001].",
        },
        note: { type: "string", description: "One sentence on what this page is for in this matchup." },
      },
    },

    skillOrder: {
      type: "object",
      additionalProperties: false,
      required: ["maxOrder", "firstThree", "note"],
      properties: {
        maxOrder: {
          type: "array",
          items: { type: "string", enum: ["Q", "W", "E"] },
          description: "Exactly 3 letters: a permutation of Q, W and E, highest priority first.",
        },
        firstThree: {
          type: "array",
          items: { type: "string", enum: ["Q", "W", "E"] },
          description: "The first three points, levels 1-3. R is never available before level 6.",
        },
        note: { type: "string", description: "One sentence, only if the order is unusual for this matchup." },
      },
    },

    startingItems: {
      type: "array",
      items: { type: "integer" },
      description: "Data Dragon item ids bought before leaving the fountain, including consumables.",
    },
    startingNote: { type: "string", description: "One sentence on the start in this lane." },

    firstBack: {
      type: "object",
      additionalProperties: false,
      required: ["gold", "itemIds", "note"],
      properties: {
        gold: { type: "integer", description: "Gold worth backing for." },
        itemIds: { type: "array", items: { type: "integer" } },
        note: { type: "string" },
      },
    },

    coreBuild: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["itemId", "why"],
        properties: {
          itemId: { type: "integer" },
          why: { type: "string", description: "One sentence: what it does for this matchup." },
        },
      },
      description: "2 to 4 finished items, in build order.",
    },

    situational: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["itemId", "trigger"],
        properties: {
          itemId: { type: "integer" },
          trigger: { type: "string", description: "The enemy condition that makes this item correct." },
        },
      },
      description: "2 to 5 swaps, each tied to something the enemy did.",
    },

    enemyThreat: {
      type: "object",
      additionalProperties: false,
      required: ["slot", "rank", "cooldownSeconds", "whatItDoes", "howToPunish"],
      properties: {
        slot: { type: "string", enum: ["P", "Q", "W", "E", "R"] },
        rank: { type: "integer", description: "The rank they will have it at in lane, 1-5." },
        cooldownSeconds: {
          type: "number",
          description: "Must be one of the cooldown values supplied for that spell at that rank.",
        },
        whatItDoes: { type: "string" },
        howToPunish: { type: "string", description: "What to do in the window after they use it." },
      },
      description: "The one ability to play around.",
    },

    beats: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["marker", "edge", "advice"],
        properties: {
          marker: {
            type: "string",
            enum: ["level-1", "level-2", "level-3", "level-6", "first-back", "level-9", "11-minutes", "after-lane"],
          },
          edge: { type: "string", enum: ["you", "them", "even"] },
          advice: { type: "string", description: "One sentence: what to do at this point." },
        },
      },
      description: "4 to 6 moments in lane, in order.",
    },

    wavePlan: {
      type: "object",
      additionalProperties: false,
      required: ["earlyWaves", "afterSix", "recallWindow"],
      properties: {
        earlyWaves: { type: "string" },
        afterSix: { type: "string" },
        recallWindow: { type: "string" },
      },
    },

    difficulty: { type: "string", enum: ["free", "even", "hard", "very-hard"] },
    summary: { type: "string", description: "One sentence under 200 characters: how this lane is won." },
    winCondition: { type: "string", description: "One sentence: what has to be true for you to win." },

    tips: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "detail"],
        properties: {
          title: { type: "string", description: "3 to 6 words." },
          detail: { type: "string", description: "One or two sentences." },
        },
      },
      description: "2 to 4 tips that only make sense in this matchup.",
    },

    avoid: {
      type: "array",
      items: { type: "string" },
      description: "2 to 3 mistakes that lose this lane, one sentence each.",
    },

    alternative: {
      type: "object",
      additionalProperties: false,
      required: ["when", "keystone", "summonerSpells", "note"],
      properties: {
        when: { type: "string", description: "The situation where the other line is better." },
        keystone: { type: "integer" },
        summonerSpells: { type: "array", items: { type: "integer", enum: CLASSIC_SPELL_KEYS } },
        note: { type: "string" },
      },
      description: "A second viable line, always.",
    },

    confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
} as const;

export const PERSONAL_NOTES_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["headline", "notes", "drill"],
  properties: {
    headline: { type: "string", description: "One sentence about this player in this matchup." },
    notes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["source", "line"],
        properties: {
          source: { type: "string", enum: ["your-record", "your-habits", "their-habits", "their-pool"] },
          line: { type: "string", description: "One sentence quoting the number it came from." },
        },
      },
      description: "3 to 5 notes, each tied to a supplied number.",
    },
    drill: { type: "string", description: "One thing to practise in this game." },
  },
} as const;
