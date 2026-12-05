/**
 * The scheduler capability (docs/specs/03-backend.md section 6): EventBridge
 * Scheduler in the stages, recorded schedules locally and in tests, which
 * `POST /local/run/scheduled-share/<letterId>` runs.
 */
export interface OneTimeSchedule {
  name: string;
  /** Local date and time, `2026-12-24T09:00`. */
  at: string;
  timeZone: string;
  letterId: string;
}

export interface Scheduler {
  /** Creates a schedule that runs once and deletes itself, replacing one of the same name. */
  schedule(schedule: OneTimeSchedule): Promise<void>;
  /** Deletes a schedule; one already gone is not an error. */
  cancel(name: string): Promise<void>;
  status(): Promise<{ available: boolean; detail: string }>;
}

/** For roots that build the letter services but never schedule, such as the public bundle. */
export const NO_SCHEDULER: Scheduler = {
  schedule: () => Promise.reject(new Error("This bundle schedules nothing.")),
  cancel: () => Promise.reject(new Error("This bundle schedules nothing.")),
  status: () => Promise.resolve({ available: false, detail: "Schedules nothing." }),
};

/** Keeps schedules in memory, for the local server and tests. */
export function createRecordingScheduler(): Scheduler & {
  schedules: Map<string, OneTimeSchedule>;
  reset(): void;
} {
  const schedules = new Map<string, OneTimeSchedule>();
  return {
    schedules,
    schedule: (schedule) => {
      schedules.set(schedule.name, { ...schedule });
      return Promise.resolve();
    },
    cancel: (name) => {
      schedules.delete(name);
      return Promise.resolve();
    },
    status: () =>
      Promise.resolve({
        available: true,
        detail: "Records schedules; POST /local/run/scheduled-share/<letterId> runs one.",
      }),
    reset: () => {
      schedules.clear();
    },
  };
}
