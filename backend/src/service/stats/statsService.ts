import type { Counter, Counters, StatsDao } from "../../dao/stats/statsDao";
import type { Logger } from "../../logger";
import type { PublicStatsResponse } from "../../models/api/publicStats";

const DAY = 86_400_000;
export const dayOf = (time: number): string => new Date(time).toISOString().slice(0, 10);

export interface StatsServiceDeps {
  stats: StatsDao;
  now: () => number;
  log: Logger;
}

/** What services count; recording never fails the request that counts. */
export interface StatsRecorder {
  record(counter: Counter): Promise<void>;
}

export interface StatsService extends StatsRecorder {
  totals(): Promise<PublicStatsResponse>;
  /** The last `days` days' counters, oldest first, for the weekly email and the admin console. */
  daily(days: number): Promise<{ day: string; counters: Counters }[]>;
}

/** Statistics (docs/specs/03-backend.md section 2.10 rules 4 and 5). */
export function createStatsService(deps: StatsServiceDeps): StatsService {
  return {
    async record(counter) {
      try {
        await deps.stats.increment(dayOf(deps.now()), counter);
      } catch (error: unknown) {
        deps.log.error("counter not recorded", { counter, error });
      }
    },
    async totals() {
      const total = await deps.stats.get("TOTAL");
      return { lettersWritten: total.lettersCreated, lettersShared: total.lettersShared };
    },
    async daily(days) {
      const today = deps.now();
      return Promise.all(
        Array.from({ length: days }, async (_unused, index) => {
          const day = dayOf(today - (days - 1 - index) * DAY);
          return { day, counters: await deps.stats.get(day) };
        }),
      );
    },
  };
}

/** For roots and tests that count nothing. */
export const NO_STATS: StatsRecorder = { record: () => Promise.resolve() };
