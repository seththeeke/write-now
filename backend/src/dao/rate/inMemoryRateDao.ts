import type { RateDao } from "./rateDao";

/** `RateDao` in memory, for the local server and unit tests. */
export function createInMemoryRateDao(): RateDao & { reset(): void } {
  const counts = new Map<string, number>();
  return {
    consume(scope, subject, window, limit) {
      const key = `${scope}#${subject}#${window}`;
      const count = counts.get(key) ?? 0;
      if (count >= limit) return Promise.resolve(false);
      counts.set(key, count + 1);
      return Promise.resolve(true);
    },
    reset: () => {
      counts.clear();
    },
  };
}
