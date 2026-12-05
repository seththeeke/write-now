import type { StatsDao } from "../dao/stats/statsDao";
import type { RateDao } from "../dao/rate/rateDao";
import type { Logger } from "../logger";
import { createContactService, type ContactService } from "../service/contact/contactService";
import type { EmailSender } from "../service/email/emailSender";
import { createRateLimiter } from "../service/rate/rateLimiter";
import { createStatsService, type StatsService } from "../service/stats/statsService";
import { createWeeklyStats, type WeeklyStats } from "../service/stats/weeklyStats";

/** Where the weekly email goes on a developer machine; the recording sink keeps it. */
export const LOCAL_ALERT_EMAIL = "alerts@writenow.test";

/** Statistics, the contact form and the weekly email on the local server. */
export function createStatsProviders(deps: {
  stats: StatsDao;
  rates: RateDao;
  email: EmailSender;
  log: Logger;
}): { stats: StatsService; contact: ContactService; weekly: WeeklyStats } {
  const stats = createStatsService({
    stats: deps.stats,
    now: Date.now,
    log: deps.log.child({ service: "stats" }),
  });
  return {
    stats,
    contact: createContactService({
      email: deps.email,
      limiter: createRateLimiter(deps.rates, Date.now),
    }),
    weekly: createWeeklyStats({ stats, email: deps.email, to: LOCAL_ALERT_EMAIL }),
  };
}
