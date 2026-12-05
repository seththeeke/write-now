/** The counters each day and in total (`STATS#<yyyy-mm-dd>` or `STATS#TOTAL` / `COUNTERS`, section 3.2). */
export const COUNTERS = [
  "lettersCreated",
  "lettersShared",
  "lettersOpened",
  "accountsCreated",
] as const;
export type Counter = (typeof COUNTERS)[number];
export type Counters = Record<Counter, number>;

export interface StatsDao {
  /** Adds one to a counter for the day and in total. */
  increment(day: string, counter: Counter): Promise<void>;
  /** A day's counters, or `TOTAL`; missing counters read as 0. */
  get(day: string): Promise<Counters>;
}

export const emptyCounters = (): Counters => ({
  lettersCreated: 0,
  lettersShared: 0,
  lettersOpened: 0,
  accountsCreated: 0,
});
