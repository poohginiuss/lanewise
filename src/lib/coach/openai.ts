import "server-only";
import { createHash } from "node:crypto";
import { CoachError } from "./errors";

/*
  The one place this app talks to OpenAI.

  Plain `fetch` against the Responses API, because the SDK is a runtime
  dependency for something that is one POST, and a single choke point is what
  makes the money guarantees checkable: every request here sets `store: false`
  so nothing is retained for thirty days, pins `reasoning.effort` so the
  medium default can't triple the bill, and reports the cached-token count the
  prompt cache is supposed to earn.

  Nothing about the coach lives here — no prompt, no schema, no cache ladder.
  This module knows how to ask and how to read the answer.
*/

/** `OPENAI_BASE_URL` points this at a stub for tests, or at a proxy. */
const baseUrl = () => process.env.OPENAI_BASE_URL?.replace(/\/$/, "") || "https://api.openai.com/v1";
const endpoint = () => `${baseUrl()}/responses`;

/** Long, because a reasoning model writing a whole plan is slow, not stuck. */
const TIMEOUT_MS = 45_000;

/** A transient 5xx or dropped socket is worth one immediate retry, not a storm. */
const RETRY_DELAY_MS = 600;

/**
 * The longest a 429 back-off may be before waiting stops being cheaper than
 * telling the caller to come back: past this the request is already slower
 * than the page it blocks.
 */
const MAX_RETRY_WAIT_MS = 10_000;

/** Assumed when a 429 arrives without a usable `Retry-After`. */
const DEFAULT_RETRY_AFTER_S = 2;

/** OpenAI's own vocabulary; "none" skips reasoning entirely for cheap calls. */
export type ReasoningEffort = "none" | "low" | "medium" | "high";

export type JsonSchema = Readonly<Record<string, unknown>>;

export interface OpenAiRequest {
  model: string;
  /** The static half of the prompt: identical across requests, so it caches. */
  instructions: string;
  /** The per-request half. */
  input: string;
  schema: JsonSchema;
  /** Names the schema in the response format; letters, digits and underscores. */
  schemaName: string;
  maxOutputTokens: number;
  /** Never defaulted: the API's own default is "medium" and costs accordingly. */
  effort: ReasoningEffort;
  /**
   * Marks the end of `instructions` as a prompt-cache breakpoint. Worth it
   * only for a prefix long enough for OpenAI to cache at all; on a short one
   * the field is noise.
   */
  cacheStatic?: boolean;
}

/** `cached` is the part of `input` OpenAI served from its prompt cache. */
export interface OpenAiUsage {
  input: number;
  cached: number;
  output: number;
}

export interface OpenAiResult<T> {
  value: T;
  usage: OpenAiUsage;
  model: string;
}

/* -------------------------------------------------------------------------- */
/* Reading the response                                                        */
/* -------------------------------------------------------------------------- */

interface ContentPart {
  type?: string;
  text?: string;
  /** Present when the API has already parsed the structured output for us. */
  parsed?: unknown;
  refusal?: string;
}

interface OutputItem {
  type?: string;
  content?: ContentPart[];
}

interface ResponseBody {
  model?: string;
  status?: string;
  incomplete_details?: { reason?: string };
  output?: OutputItem[];
  output_text?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    input_tokens_details?: { cached_tokens?: number };
  };
  error?: { message?: string } | null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const count = (value: unknown): number => (typeof value === "number" && value >= 0 ? value : 0);

/**
 * `Retry-After` is either a count of seconds or an HTTP date. Only the first
 * is worth honouring: a date we mis-parse would hold the request for hours.
 */
function retryAfterSeconds(response: Response): number {
  const seconds = Number(response.headers.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_RETRY_AFTER_S;
}

/** The provider's own message, for the server log — never for the screen. */
async function describe(response: Response): Promise<string> {
  const body = await response.text().catch(() => "");
  try {
    const message = (JSON.parse(body) as ResponseBody).error?.message;
    if (message) return message;
  } catch {
    // Not every failure is JSON; a gateway timeout is an HTML page.
  }
  return body.slice(0, 200) || response.statusText;
}

/**
 * The structured answer, wherever this response put it. The Responses API
 * nests output items, each with content parts, and a model that declined
 * answers with a refusal part instead of text — which is a well-formed
 * response carrying no plan, so it has to be recognised rather than parsed.
 */
function readAnswer(body: ResponseBody): { value: unknown } | { refusal: string } | null {
  for (const item of body.output ?? []) {
    // Reasoning items sit alongside the message and carry no content.
    if (item.type !== "message") continue;
    for (const part of item.content ?? []) {
      if (typeof part.refusal === "string" && part.refusal) return { refusal: part.refusal };
      if (part.type !== "output_text") continue;
      if (part.parsed !== undefined && part.parsed !== null) return { value: part.parsed };
      if (typeof part.text === "string") return { value: JSON.parse(part.text) };
    }
  }
  // The flattened convenience field, for responses that ship it instead.
  if (typeof body.output_text === "string" && body.output_text) {
    return { value: JSON.parse(body.output_text) };
  }
  return null;
}

function buildBody(request: OpenAiRequest): string {
  const developer: Record<string, unknown> = {
    type: "input_text",
    text: request.instructions,
  };
  if (request.cacheStatic !== false) {
    developer.prompt_cache_breakpoint = { mode: "explicit" };
  }

  return JSON.stringify({
    model: request.model,
    reasoning: { effort: request.effort },
    // The Responses API retains everything for thirty days unless told not to,
    // and these prompts carry a player's own match history.
    store: false,
    max_output_tokens: request.maxOutputTokens,
    // Structured outputs on this API sit at `text.format`, with the schema a
    // sibling of `type` and `name` — not the Chat Completions `response_format`
    // wrapper, which this endpoint accepts and then ignores.
    text: {
      format: {
        type: "json_schema",
        name: request.schemaName,
        strict: true,
        schema: request.schema,
      },
    },
    input: [
      { role: "developer", content: [developer] },
      { role: "user", content: [{ type: "input_text", text: request.input }] },
    ],
  });
}

/* -------------------------------------------------------------------------- */
/* The call                                                                    */
/* -------------------------------------------------------------------------- */

/* Only plain data on globalThis, so in-flight calls survive a hot reload. */
const store = globalThis as typeof globalThis & {
  __coachOpenAiInflight?: Map<string, Promise<unknown>>;
};
const inflight = (store.__coachOpenAiInflight ??= new Map());

async function send<T>(apiKey: string, body: string, model: string): Promise<OpenAiResult<T>> {
  // One retry covers a transient 5xx, a dropped socket, or a short 429 back-off.
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await fetch(endpoint(), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      if (attempt === 0) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      throw new CoachError("unavailable", "Couldn't reach OpenAI");
    }

    if (response.status === 401 || response.status === 403) {
      throw new CoachError("unauthorized", `OpenAI rejected the key: ${await describe(response)}`);
    }

    if (response.status === 429) {
      const wait = retryAfterSeconds(response);
      if (attempt === 0 && wait * 1000 <= MAX_RETRY_WAIT_MS) {
        await sleep(wait * 1000);
        continue;
      }
      throw new CoachError("rate-limited", "OpenAI rate limit reached", wait);
    }

    if (response.status >= 500 && attempt === 0) {
      await sleep(RETRY_DELAY_MS);
      continue;
    }

    if (!response.ok) {
      throw new CoachError("unavailable", `OpenAI returned ${response.status}: ${await describe(response)}`);
    }

    return read<T>(await response.json(), model);
  }
}

function read<T>(payload: unknown, model: string): OpenAiResult<T> {
  const body = payload as ResponseBody;

  // A truncated answer is well-formed JSON up to the cut and nothing after it,
  // so the status is the only honest place to catch it.
  if (body.status === "incomplete") {
    const reason = body.incomplete_details?.reason ?? "unknown";
    throw new CoachError("unavailable", `OpenAI stopped early (${reason})`);
  }
  if (body.status && body.status !== "completed") {
    throw new CoachError("unavailable", `OpenAI returned status ${body.status}`);
  }

  let answer: { value: unknown } | { refusal: string } | null;
  try {
    answer = readAnswer(body);
  } catch {
    throw new CoachError("invalid-output", "OpenAI returned text that is not JSON");
  }
  if (!answer) throw new CoachError("invalid-output", "OpenAI returned no structured output");
  if ("refusal" in answer) {
    throw new CoachError("invalid-output", `OpenAI declined: ${answer.refusal}`);
  }

  const usage: OpenAiUsage = {
    input: count(body.usage?.input_tokens),
    // Reported as a subset of `input_tokens`, not as an extra line.
    cached: count(body.usage?.input_tokens_details?.cached_tokens),
    output: count(body.usage?.output_tokens),
  };

  // A breakpoint that stops matching — a reordered catalogue, a date that crept
  // into the prefix — costs ten times as much and changes nothing on screen,
  // so the only way to notice it is to watch this number while developing.
  if (process.env.NODE_ENV !== "production") {
    console.info(
      `[coach] ${model}: ${usage.input} input tokens (${usage.cached} cached), ${usage.output} output`,
    );
  }

  // The id we asked for and price against, not the snapshot OpenAI resolved it
  // to: MODEL_RATES and the cache envelope are both keyed by the former.
  return { value: answer.value as T, usage, model };
}

/**
 * One structured-output call. Throws `CoachError` and nothing else, so the
 * caller can decide between a stale plan and an error without unwrapping
 * provider internals.
 *
 * Identical requests in flight at the same time share one call: a matchup
 * link dropped into a Discord arrives as a burst of cold requests that are
 * byte-for-byte the same, and each of them would otherwise be billed.
 */
export async function callOpenAI<T>(request: OpenAiRequest): Promise<OpenAiResult<T>> {
  // Read here rather than at module scope so a key added to .env.local takes
  // effect on the next request instead of the next restart.
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new CoachError("unauthorized", "OPENAI_API_KEY is not set in .env.local");
  }

  const body = buildBody(request);
  // The body is the whole request, so its digest is the only key that can't
  // collide across models, prompts, schemas and reasoning effort.
  const key = createHash("sha1").update(body).digest("hex");

  const pending = inflight.get(key);
  if (pending) return pending as Promise<OpenAiResult<T>>;

  const call = send<T>(apiKey, body, request.model);
  inflight.set(key, call);
  try {
    return await call;
  } finally {
    if (inflight.get(key) === call) inflight.delete(key);
  }
}
