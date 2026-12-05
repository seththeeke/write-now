import { logger } from "../../../logger";
import { createSesEmailSender } from "../../../service/email/sesEmailSender";
import { createStatsService } from "../../../service/stats/statsService";
import { createWeeklyStats, type WeeklyStats } from "../../../service/stats/weeklyStats";
import { createLibraryStorage, requiredEnv } from "../../../service/storage";

/** The `weeklyStats` job: every Monday at 13:00 UTC, the week's counters to the alert address. */
export function deployedWeeklyStats(env: NodeJS.ProcessEnv): WeeklyStats {
  const library = createLibraryStorage(requiredEnv(env, "LIBRARY_TABLE"));
  return createWeeklyStats({
    stats: createStatsService({
      stats: library.stats,
      now: Date.now,
      log: logger.child({ job: "weeklyStats" }),
    }),
    email: createSesEmailSender(),
    to: requiredEnv(env, "ALERT_EMAIL"),
  });
}

let job: WeeklyStats | undefined;

export const handler = async (): Promise<void> => {
  job ??= deployedWeeklyStats(process.env);
  await job.send();
};
