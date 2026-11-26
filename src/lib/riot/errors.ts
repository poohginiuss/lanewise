export type RiotErrorKind =
  | "not-found"
  | "rate-limited"
  | "unauthorized"
  | "bad-request"
  | "unavailable";

/** Every Riot failure is normalised to one of a few kinds the UI can explain. */
export class RiotApiError extends Error {
  constructor(
    readonly kind: RiotErrorKind,
    message: string,
    readonly status?: number,
    /** Seconds until a retry can succeed, for `rate-limited`. */
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "RiotApiError";
  }
}

/**
 * Recognises a Riot error by its shape, not `instanceof`: in development a
 * hot reload creates a fresh `RiotApiError` class, while long-lived objects
 * (the rate limiter, cached promises) can still throw the previous one.
 */
export function isRiotError(error: unknown, kind?: RiotErrorKind): error is RiotApiError {
  if (!(error instanceof Error) || error.name !== "RiotApiError") return false;
  const actual = (error as Partial<RiotApiError>).kind;
  return typeof actual === "string" && (kind === undefined || actual === kind);
}

export function errorFromStatus(status: number, retryAfter?: number): RiotApiError {
  if (status === 404) return new RiotApiError("not-found", "Not found", status);
  if (status === 429) {
    return new RiotApiError(
      "rate-limited",
      "Riot API rate limit reached",
      status,
      retryAfter,
    );
  }
  if (status === 401 || status === 403) {
    return new RiotApiError(
      "unauthorized",
      "The Riot API key is missing, invalid or expired",
      status,
    );
  }
  if (status === 400) return new RiotApiError("bad-request", "Bad request", status);
  return new RiotApiError("unavailable", `Riot API returned ${status}`, status);
}
