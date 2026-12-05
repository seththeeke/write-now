import { z } from "zod";

/**
 * Epoch milliseconds from a stored timestamp. Legacy items hold numbers, and one
 * account holds a string (docs/legacy/README.md section 2.3), either digits or a
 * date; anything unreadable is 0 rather than a failed read.
 */
export function toMillis(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    if (/^\d+$/.test(value)) return Number(value);
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

export const StoredTimestampSchema = z.unknown().transform(toMillis);
