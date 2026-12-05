import { COUNTERS } from "../../dao/stats/statsDao";
import type { EmailSender } from "../email/emailSender";
import type { StatsService } from "./statsService";

const LABELS: Record<(typeof COUNTERS)[number], string> = {
  lettersCreated: "Letters written",
  lettersShared: "Letters shared",
  lettersOpened: "Letters opened",
  accountsCreated: "Accounts created",
};

export interface WeeklyStats {
  send(): Promise<void>;
}

/**
 * The Monday email of the last 7 days' counters to the alert address
 * (docs/specs/03-backend.md section 2.10 rule 5, issue #73). The Premium count
 * joins with the entitlements of leg PRM-1.
 */
export function createWeeklyStats(deps: {
  stats: StatsService;
  email: EmailSender;
  to: string;
}): WeeklyStats {
  return {
    async send() {
      const days = await deps.stats.daily(7);
      const first = days[0]?.day ?? "";
      const last = days[days.length - 1]?.day ?? "";
      const lines = COUNTERS.map(
        (counter) =>
          `${LABELS[counter]}: ${String(days.reduce((sum, day) => sum + day.counters[counter], 0))}`,
      );
      await deps.email.send({
        to: deps.to,
        subject: `WriteNow week of ${first} to ${last}`,
        text: [`The last 7 days, ${first} to ${last}:`, ...lines].join("\n"),
        html: `<p>The last 7 days, ${first} to ${last}:</p><ul>${lines.map((line) => `<li>${line}</li>`).join("")}</ul>`,
      });
    },
  };
}
