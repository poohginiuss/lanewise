import "server-only";
import { getStaticData } from "@/lib/ddragon";
import { memoryGet, memoryGetStale, memorySet } from "@/lib/riot/cache";
import { coachDiskGet, coachDiskSet } from "./cache";
import { getCoachCatalog } from "./catalog";
import { CoachError, isCoachError } from "./errors";
import {
  allowGeneration,
  budgetLeft,
  estimateCost,
  releaseCoachSlot,
  spend,
  takeCoachSlot,
} from "./limit";
import { callOpenAI, type ReasoningEffort } from "./openai";
import { buildDynamicBlock } from "./prompt";
import type { TierBand } from "./resolve";
import {
  COACH_MODEL,
  MATCHUP_PLAN_SCHEMA,
  NOTES_MODEL,
  PERSONAL_NOTES_SCHEMA,
  PROMPT_VERSION,
} from "./schema";
import type {
  ChampionDetail,
  CoachCatalog,
  MatchupEvidence,
  MatchupPlan,
  PersonalNotes,
  Role,
  SideEvidence,
} from "./types";
import { ROLE_LABELS } from "./types";
import { repairHint, validatePlan } from "./validate";

/*
  What a matchup page asks for, and everything that has to happen before an
  answer costs money.

  A generated plan is expensive and a matchup is not personal, so the same
  advice is written once and handed to everyone who asks for it: memory first,
  then disk, then a shared in-flight promise, and only then the limiters and
  the model. The cache key is the matchup, so a link that spreads through a
  Discord is one generation, not one per click.

  Personal notes are the opposite: they are about one player's own games, so
  they never touch the disk and expire in half an hour.

  Nothing here throws. A page that has resolved two champions should render
  the Riot facts either way, and an error is something it shows beside them.
*/

/** How long a plan is served without asking anything. */
const MEMORY_TTL_MS = 6 * 60 * 60 * 1000;

/** Patches land every two weeks; past that a plan describes a different game. */
const DISK_TTL_MS = 14 * 24 * 60 * 60 * 1000;

/** Notes are about the last game played, so one new game expires them anyway. */
const NOTES_TTL_MS = 30 * 60 * 1000;

/**
 * Enough for the plan plus the model's reasoning. Truncation loses the whole
 * answer and still bills for it, so the ceiling is set where no complete plan
 * has ever reached rather than where a typical one lands.
 */
const PLAN_MAX_OUTPUT_TOKENS = 6_000;
const NOTES_MAX_OUTPUT_TOKENS = 1_200;

/**
 * The plan is a choice between known options, not a derivation: the catalogue
 * already did the hard part. Low thinks long enough to weigh a matchup and
 * costs a fraction of the default.
 */
const PLAN_EFFORT: ReasoningEffort = "low";

/** Notes only restate supplied numbers; reasoning would be paid for nothing. */
const NOTES_EFFORT: ReasoningEffort = "none";

/** A concurrency wall clears in seconds, so this is a wait, not a failure. */
const BUSY_RETRY_S = 10;

/** Enough of a puuid to separate two players, too little to identify one. */
const PUUID_PREFIX = 8;

/** Their most-played champions worth naming; below this it is noise. */
const POOL_SHOWN = 3;

/** Provider prose is rendered as text, so only length is left to police. */
const MAX_SENTENCE = 240;

/**
 * How the model should picture the player. The band is a slug in the cache
 * key and a phrase in the prompt, and the two must not be the same string:
 * one has to stay stable for the cache, the other has to read as English.
 */
const TIER_BAND_PROMPT: Record<TierBand, string> = {
  "iron-bronze": "Iron and Bronze",
  "silver-gold": "Silver and Gold",
  "plat-emerald": "Platinum and Emerald",
  "diamond-plus": "Diamond and above",
  any: "typical ranked",
};

/* -------------------------------------------------------------------------- */
/* The result the page gets                                                    */
/* -------------------------------------------------------------------------- */

/** What was cached, rather than what was returned: `stale` is decided per read. */
interface Cached<T> {
  value: T;
  generatedAt: number;
  model: string;
  /** Sections the validator removed, in the words the page can show. */
  dropped: string[];
}

export type CoachResult<T> =
  | {
      kind: "ok";
      plan: T;
      generatedAt: number;
      model: string;
      dropped: string[];
      /** Served past its life because a fresh one couldn't be had. */
      stale?: true;
    }
  | { kind: "no-key" }
  | { kind: "error"; error: CoachError };

export type PlanResult = CoachResult<MatchupPlan>;
export type NotesResult = CoachResult<PersonalNotes>;

export interface MatchupPlanInput {
  myChamp: ChampionDetail;
  enemyChamp: ChampionDetail;
  role: Role;
  tierBand: TierBand;
  /** Whatever identifies the caller for the hourly cap — an IP, or a proxy header. */
  clientKey: string;
}

export interface PersonalNotesInput {
  evidence: MatchupEvidence;
  myChamp: ChampionDetail;
  enemyChamp: ChampionDetail;
  role: Role;
  puuid: string;
  /** The newest match id in the window: what makes one more game a cache miss. */
  lastMatchId: string;
}

function served<T>(entry: Cached<T>, stale?: true): CoachResult<T> {
  const result: CoachResult<T> = {
    kind: "ok",
    plan: entry.value,
    generatedAt: entry.generatedAt,
    model: entry.model,
    dropped: entry.dropped,
  };
  return stale ? { ...result, stale } : result;
}

/**
 * The failure path, which is rarely a failure: a plan that has aged out is
 * still the right advice for this patch, so a limiter or an outage serves it
 * with a stale marker rather than an apology. Only a plan that failed its own
 * checks is withheld, because a wrong item id is worse than no card.
 */
function failed<T>(key: string, error: unknown): CoachResult<T> {
  const coachError = isCoachError(error)
    ? error
    : new CoachError("unavailable", error instanceof Error ? error.message : "The coach failed");

  if (coachError.kind !== "invalid-output" && coachError.kind !== "unauthorized") {
    const stale = memoryGetStale<Cached<T>>(key);
    if (stale) return served(stale, true);
  }
  return { kind: "error", error: coachError };
}

/* -------------------------------------------------------------------------- */
/* The limiters                                                                */
/* -------------------------------------------------------------------------- */

/** The daily budget resets at UTC midnight, so that is when a retry can work. */
function secondsToUtcMidnight(): number {
  const now = new Date();
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((midnight - now.getTime()) / 1000));
}

/**
 * Everything that has to be true before a request may spend money. Returns
 * null when it may — and has then TAKEN a concurrency slot, which the caller
 * must release in a `finally`.
 *
 * The order is deliberate: the free checks run first, so a request stopped by
 * the daily ceiling does not also burn one of the caller's hourly tokens.
 */
function claim(clientKey: string | null): CoachError | null {
  if (budgetLeft() <= 0) {
    return new CoachError("rate-limited", "The daily OpenAI budget is spent", secondsToUtcMidnight());
  }
  if (!takeCoachSlot()) {
    return new CoachError("busy", "Too many plans are being written at once", BUSY_RETRY_S);
  }
  // Skipped for notes: they ride along with a plan the caller has already paid
  // a token for, and charging twice would halve the plans an hour really buys.
  if (clientKey !== null) {
    const allowed = allowGeneration(clientKey);
    if (!allowed.ok) {
      releaseCoachSlot();
      return new CoachError("rate-limited", "This client is out of generations", allowed.retryAfter);
    }
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Generating a plan                                                           */
/* -------------------------------------------------------------------------- */

/* Only plain data on globalThis, so the shared promises survive a hot reload. */
const store = globalThis as typeof globalThis & {
  __coachInflight?: Map<string, Promise<unknown>>;
};
const inflight = (store.__coachInflight ??= new Map());

/** Runs `work` once per key, however many callers arrive while it is running. */
async function once<T>(key: string, work: () => Promise<Cached<T>>): Promise<Cached<T>> {
  const pending = inflight.get(key);
  if (pending) return pending as Promise<Cached<T>>;

  const running = work();
  inflight.set(key, running);
  try {
    return await running;
  } finally {
    if (inflight.get(key) === running) inflight.delete(key);
  }
}

/** One call plus one check. The cost is booked whether or not the answer passes. */
async function attempt(catalog: CoachCatalog, input: string, enemy: ChampionDetail, role: Role) {
  const answer = await callOpenAI<unknown>({
    model: COACH_MODEL,
    instructions: catalog.staticBlock,
    input,
    schema: MATCHUP_PLAN_SCHEMA,
    schemaName: "matchup_plan",
    maxOutputTokens: PLAN_MAX_OUTPUT_TOKENS,
    effort: PLAN_EFFORT,
    cacheStatic: true,
  });
  spend(estimateCost(answer.usage, COACH_MODEL));
  return validatePlan(answer.value, catalog, enemy, role);
}

async function generatePlan(
  catalog: CoachCatalog,
  { myChamp, enemyChamp, role, tierBand }: MatchupPlanInput,
): Promise<Cached<MatchupPlan>> {
  const dynamic = buildDynamicBlock({
    me: myChamp,
    them: enemyChamp,
    role,
    tierBand: TIER_BAND_PROMPT[tierBand],
    patch: catalog.patch,
  });

  let checked = await attempt(catalog, dynamic, enemyChamp, role);

  // Exactly one repair. A model that fails the same catalogue twice is not
  // going to pass on a third try, and each attempt is a full-price call.
  if ("failed" in checked && budgetLeft() > 0) {
    const retry = `${dynamic}\n\n${repairHint(checked.failed)}`;
    checked = await attempt(catalog, retry, enemyChamp, role);
  }
  if ("failed" in checked) {
    throw new CoachError("invalid-output", checked.failed.join("; "));
  }

  return {
    value: checked.plan,
    generatedAt: Date.now(),
    model: COACH_MODEL,
    dropped: checked.dropped,
  };
}

/**
 * The plan for one matchup. Never throws: every failure comes back as a kind
 * the page can explain, and an expired plan is offered before any of them.
 *
 * The cache key is the matchup and nothing else — champion KEYS, the lane and
 * the tier band. No puuid, no Riot ID, no match id: this entry is written once
 * and served to every player who opens the same matchup, so anything personal
 * in the key would be a personal answer handed to a stranger.
 */
export async function loadMatchupPlan(input: MatchupPlanInput): Promise<PlanResult> {
  if (!process.env.OPENAI_API_KEY?.trim()) return { kind: "no-key" };

  let catalog: CoachCatalog;
  try {
    catalog = await getCoachCatalog();
  } catch {
    // Without the catalogue there is no prompt and nothing to check an answer
    // against, so this is not a cache miss — it is a request that cannot run.
    return { kind: "error", error: new CoachError("unavailable", "Data Dragon is not answering") };
  }

  const { myChamp, enemyChamp, role, tierBand, clientKey } = input;
  const key = `coach:plan:v${PROMPT_VERSION}:${catalog.version}:${myChamp.key}:${enemyChamp.key}:${role}:${tierBand}`;

  const fresh = memoryGet<Cached<MatchupPlan>>(key);
  if (fresh) return served(fresh);

  const stored = await coachDiskGet<Cached<MatchupPlan>>(key, {
    promptVersion: PROMPT_VERSION,
    ddVersion: catalog.version,
    maxAgeMs: DISK_TTL_MS,
  });
  if (stored) {
    memorySet(key, stored, MEMORY_TTL_MS);
    return served(stored);
  }

  // Joining a generation already under way costs nothing and skips the
  // limiters: the request it would charge for is the one already running.
  const pending = inflight.get(key) as Promise<Cached<MatchupPlan>> | undefined;
  if (pending) {
    try {
      return served(await pending);
    } catch (error) {
      return failed(key, error);
    }
  }

  const blocked = claim(clientKey);
  if (blocked) return failed(key, blocked);

  try {
    const entry = await once(key, async () => {
      const generated = await generatePlan(catalog, input);
      // Cached only once it has passed validation: a plan with an item id
      // this patch never had would render as grey boxes for fourteen days.
      memorySet(key, generated, MEMORY_TTL_MS);
      await coachDiskSet(key, generated, {
        promptVersion: PROMPT_VERSION,
        ddVersion: catalog.version,
        model: generated.model,
      });
      return generated;
    });
    return served(entry);
  } catch (error) {
    return failed(key, error);
  } finally {
    releaseCoachSlot();
  }
}

/* -------------------------------------------------------------------------- */
/* Personal notes                                                              */
/* -------------------------------------------------------------------------- */

const NOTES_INSTRUCTIONS = [
  "You write a few short notes about one player, for the matchup page they are reading in champion select.",
  "",
  "Rules:",
  "1. Every note quotes a number from the data you are given. A sentence with no number in it is not a note.",
  "2. Those numbers are everything you know about this player. Never add one, and never name a champion, item or rune that does not appear below.",
  "3. Say what a number is worth: a record over three games is three games, not a trend.",
  "4. Write plain sentences for someone with thirty seconds: no markdown, no lists inside a sentence.",
  "5. The drill is one thing to do in this game, and it points at one of the numbers.",
].join("\n");

const percent = (rate: number) => `${Math.round(rate * 100)}%`;
const round1 = (value: number) => (Math.round(value * 10) / 10).toString();

/** A build is only worth quoting by name; ids mean nothing in a sentence. */
function buildLine(side: SideEvidence, catalog: CoachCatalog): string | null {
  const build = side.build;
  if (!build) return null;

  const spells = build.spells.map((key) => catalog.spells.get(key)?.name).filter(Boolean);
  const keystone = build.keystone === null ? null : catalog.runes.get(build.keystone)?.name;
  const items = build.items.map((id) => catalog.items.get(id)?.name).filter(Boolean);

  const parts = [
    spells.length ? `summoner spells ${spells.join(", ")}` : null,
    keystone ? `keystone ${keystone}` : null,
    items.length ? `items ${items.join(", ")}` : null,
  ].filter(Boolean);
  if (!parts.length) return null;

  return `over ${build.games} games, ${build.wins} won — ${parts.join(" · ")}`;
}

function sideLines(
  side: SideEvidence,
  champion: ChampionDetail,
  role: Role,
  whose: "YOUR" | "THEIR",
  catalog: CoachCatalog,
  names: Map<number, string>,
): string[] {
  const lines: string[] = [];
  const lane = ROLE_LABELS[role];

  if (side.games > 0) {
    const figures = [
      `${side.games} games`,
      `${side.wins} wins`,
      side.winRate === null ? null : `${percent(side.winRate)} win rate`,
      `${round1(side.kda)} KDA`,
      `${round1(side.deaths)} deaths per game`,
      `${round1(side.csPerMinute)} cs per minute`,
    ].filter(Boolean);
    lines.push(`${whose} RECENT ${champion.name.toUpperCase()} AS ${lane.toUpperCase()}: ${figures.join(", ")}.`);
  }

  const build = buildLine(side, catalog);
  if (build) lines.push(`${whose} USUAL ${champion.name.toUpperCase()} BUILD: ${build}.`);

  const pool = side.pool
    .slice(0, POOL_SHOWN)
    .map((entry) => `${names.get(entry.key) ?? entry.key} ${entry.games} games ${entry.wins} won`);
  if (pool.length) lines.push(`${whose} CHAMPIONS AS ${lane.toUpperCase()}: ${pool.join(" · ")}.`);

  return lines;
}

/** Only figures, never prose: the model's whole job is to read these back. */
function notesBlock(input: PersonalNotesInput, catalog: CoachCatalog, names: Map<number, string>): string {
  const { evidence, myChamp, enemyChamp, role } = input;
  const lines = [
    `MATCHUP — ${myChamp.name} into ${enemyChamp.name}, ${ROLE_LABELS[role]}, patch ${catalog.patch}.`,
    "",
  ];

  if (evidence.versus) {
    const versus = [`${evidence.versus.games} games`, `${evidence.versus.wins} wins`];
    if (evidence.versus.csDiffAt10 !== null) {
      versus.push(`${round1(evidence.versus.csDiffAt10)} cs difference at 10 minutes`);
    }
    lines.push(`YOUR RECORD IN THIS EXACT MATCHUP: ${versus.join(", ")}.`);
  }
  if (evidence.me) lines.push(...sideLines(evidence.me, myChamp, role, "YOUR", catalog, names));
  if (evidence.them) lines.push(...sideLines(evidence.them, enemyChamp, role, "THEIR", catalog, names));

  lines.push(
    "",
    `TASK: write the notes for this player on ${myChamp.name} into ${enemyChamp.name}. Every note quotes one of the numbers above and says nothing the numbers do not show.`,
  );
  return lines.join("\n");
}

/** True when there is at least one figure worth quoting back. */
function hasNumbers(evidence: MatchupEvidence): boolean {
  return Boolean(evidence.versus || (evidence.me?.games ?? 0) > 0 || (evidence.them?.games ?? 0) > 0);
}

const NOTE_SOURCES: PersonalNotes["notes"][number]["source"][] = [
  "your-record",
  "your-habits",
  "their-habits",
  "their-pool",
];

const sentence = (value: unknown): string =>
  typeof value === "string" ? value.trim().slice(0, MAX_SENTENCE) : "";

/**
 * The strict schema settles the shape, so the only things left are length and
 * emptiness: notes with no lines in them is a well-formed answer to nothing.
 */
function readNotes(raw: unknown): PersonalNotes | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const answer = raw as Record<string, unknown>;

  const notes = (Array.isArray(answer.notes) ? answer.notes : []).flatMap((entry) => {
    const note = entry as Record<string, unknown>;
    const line = sentence(note.line);
    const source = NOTE_SOURCES.find((known) => known === note.source);
    return line && source ? [{ source, line }] : [];
  });
  if (!notes.length) return null;

  return { headline: sentence(answer.headline), notes, drill: sentence(answer.drill) };
}

/**
 * Notes about this player's own games. Memory only and short-lived: they are
 * about the last match played, so the next one has to change them.
 *
 * The key carries eight characters of the puuid and the last match id — enough
 * to tell two players apart in a cache, not enough to be an identifier, and
 * never written to a filename because none of this reaches the disk.
 */
export async function loadPersonalNotes(input: PersonalNotesInput): Promise<NotesResult> {
  if (!process.env.OPENAI_API_KEY?.trim()) return { kind: "no-key" };

  const { evidence, myChamp, enemyChamp, role, puuid, lastMatchId } = input;
  if (!hasNumbers(evidence)) {
    // Nothing to quote means every note would be invented, so this is cheaper
    // to refuse than to generate and then reject.
    return { kind: "error", error: new CoachError("unavailable", "No games to write notes from") };
  }

  const key = `coach:notes:v${PROMPT_VERSION}:${puuid.slice(0, PUUID_PREFIX)}:${lastMatchId}:${myChamp.key}:${enemyChamp.key}:${role}`;

  const fresh = memoryGet<Cached<PersonalNotes>>(key);
  if (fresh) return served(fresh);

  const pending = inflight.get(key) as Promise<Cached<PersonalNotes>> | undefined;
  if (pending) {
    try {
      return served(await pending);
    } catch (error) {
      return failed(key, error);
    }
  }

  let catalog: CoachCatalog;
  let names: Map<number, string>;
  try {
    catalog = await getCoachCatalog();
    names = new Map([...(await getStaticData()).champions].map(([id, champion]) => [id, champion.name]));
  } catch {
    return { kind: "error", error: new CoachError("unavailable", "Data Dragon is not answering") };
  }

  const blocked = claim(null);
  if (blocked) return failed(key, blocked);

  try {
    const entry = await once(key, async () => {
      const answer = await callOpenAI<unknown>({
        model: NOTES_MODEL,
        instructions: NOTES_INSTRUCTIONS,
        input: notesBlock(input, catalog, names),
        schema: PERSONAL_NOTES_SCHEMA,
        schemaName: "personal_notes",
        maxOutputTokens: NOTES_MAX_OUTPUT_TOKENS,
        effort: NOTES_EFFORT,
        // The instructions are a few hundred tokens, far under the length
        // OpenAI will cache, so a breakpoint here would buy nothing.
        cacheStatic: false,
      });
      spend(estimateCost(answer.usage, NOTES_MODEL));

      const notes = readNotes(answer.value);
      if (!notes) throw new CoachError("invalid-output", "The notes carried no usable lines");

      const generated: Cached<PersonalNotes> = {
        value: notes,
        generatedAt: Date.now(),
        model: NOTES_MODEL,
        dropped: [],
      };
      memorySet(key, generated, NOTES_TTL_MS);
      return generated;
    });
    return served(entry);
  } catch (error) {
    return failed(key, error);
  } finally {
    releaseCoachSlot();
  }
}
