import type { RateDao } from "../../dao/rate/rateDao";
import { RateLimitedError } from "../../models/errors";

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export interface RateLimiter {
  /** Counts one use and throws `RATE_LIMITED` past `limit` uses per fixed window of `windowMs`. */
  take(
    scope: string,
    subject: string,
    limit: number,
    windowMs: number,
    message: string,
  ): Promise<void>;
}

/** Fixed-window limits on the rate counters (docs/specs/03-backend.md section 3.2). */
export function createRateLimiter(rates: RateDao, now: () => number): RateLimiter {
  return {
    async take(scope, subject, limit, windowMs, message) {
      const start = Math.floor(now() / windowMs) * windowMs;
      const allowed = await rates.consume(
        scope,
        subject,
        new Date(start).toISOString(),
        limit,
        Math.ceil((start + windowMs) / 1000),
      );
      if (!allowed) throw new RateLimitedError(message, { limit });
    },
  };
}
