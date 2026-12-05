import { emptyCounters, type Counters, type StatsDao } from "./statsDao";

export function createInMemoryStatsDao(): StatsDao & { reset(): void } {
  const days = new Map<string, Counters>();
  const of = (day: string): Counters => {
    const counters = days.get(day) ?? emptyCounters();
    days.set(day, counters);
    return counters;
  };
  return {
    increment(day, counter) {
      of(day)[counter] += 1;
      of("TOTAL")[counter] += 1;
      return Promise.resolve();
    },
    get: (day) => Promise.resolve({ ...of(day) }),
    reset: () => {
      days.clear();
    },
  };
}
