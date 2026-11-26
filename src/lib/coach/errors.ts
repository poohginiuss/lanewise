export type CoachErrorKind =
  | "unauthorized"
  | "rate-limited"
  | "unavailable"
  | "invalid-output"
  | "busy";

/** Every coach failure is normalised to one of a few kinds the UI can explain. */
export class CoachError extends Error {
  constructor(
    readonly kind: CoachErrorKind,
    message: string,
    /** Seconds until a retry can succeed, for `rate-limited` and `busy`. */
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "CoachError";
  }
}

/**
 * Recognises a coach error by its shape, not `instanceof`: in development a
 * hot reload creates a fresh `CoachError` class, while long-lived objects
 * (the generation queue, cached promises) can still throw the previous one.
 */
export function isCoachError(error: unknown, kind?: CoachErrorKind): error is CoachError {
  if (!(error instanceof Error) || error.name !== "CoachError") return false;
  const actual = (error as Partial<CoachError>).kind;
  return typeof actual === "string" && (kind === undefined || actual === kind);
}

/**
 * What to put on screen. Never the raw message: it quotes the model, the key
 * or the schema, none of which mean anything to the person in champ select.
 */
export function coachMessage(error: CoachError): string {
  if (error.kind === "rate-limited") {
    return `The coach is at its limit for now — try again in about ${error.retryAfter ?? 60} seconds.`;
  }
  if (error.kind === "busy") {
    return `The coach is writing other plans right now — try again in about ${error.retryAfter ?? 10} seconds.`;
  }
  if (error.kind === "unauthorized") {
    return "The OpenAI key was rejected — renew OPENAI_API_KEY in .env.local.";
  }
  if (error.kind === "invalid-output") {
    return "The coach's answer didn't check out against this patch, so it wasn't shown. Try again.";
  }
  return "The coach didn't answer. Try again in a moment.";
}
