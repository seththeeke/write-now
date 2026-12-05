import { describe, expect, it } from "vitest";
import { createInMemoryStatsDao } from "../../../../src/dao/stats/inMemoryStatsDao";
import { emptyCounters } from "../../../../src/dao/stats/statsDao";
import { createRecordingEmailSender } from "../../../../src/service/email/emailSender";
import { createStatsService, dayOf, NO_STATS } from "../../../../src/service/stats/statsService";
import { createWeeklyStats } from "../../../../src/service/stats/weeklyStats";
import { memoryLogger } from "../../../support/events";

const NOW = Date.UTC(2026, 11, 7, 13);

describe("stats service", () => {
  it("records counters by UTC day and reports totals", async () => {
    const stats = createStatsService({
      stats: createInMemoryStatsDao(),
      now: () => NOW,
      log: memoryLogger().log,
    });
    await stats.record("lettersCreated");
    await stats.record("lettersCreated");
    await stats.record("lettersShared");
    expect(await stats.totals()).toEqual({ lettersWritten: 2, lettersShared: 1 });
    const week = await stats.daily(7);
    expect(week.map((entry) => entry.day)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
    ]);
    expect(week[6]?.counters.lettersCreated).toBe(2);
    expect(dayOf(NOW)).toBe("2026-12-07");
    await NO_STATS.record("lettersOpened");
  });

  it("logs a counter it could not record instead of failing the request", async () => {
    const { log, entries } = memoryLogger();
    const failing = {
      increment: () => Promise.reject(new Error("throttled")),
      get: () => Promise.resolve(emptyCounters()),
    };
    await createStatsService({ stats: failing, now: () => NOW, log }).record("lettersOpened");
    expect(JSON.stringify(entries())).toContain("counter not recorded");
  });

  it("emails the week's sums to the alert address", async () => {
    const dao = createInMemoryStatsDao();
    await dao.increment("2026-12-02", "lettersCreated");
    await dao.increment("2026-12-07", "lettersCreated");
    await dao.increment("2026-11-20", "lettersCreated");
    const email = createRecordingEmailSender();
    const stats = createStatsService({ stats: dao, now: () => NOW, log: memoryLogger().log });
    await createWeeklyStats({ stats, email, to: "alerts@example.test" }).send();
    expect(email.sent).toHaveLength(1);
    expect(email.sent[0]).toMatchObject({
      to: "alerts@example.test",
      subject: "WriteNow week of 2026-12-01 to 2026-12-07",
    });
    expect(email.sent[0]?.text).toContain("Letters written: 2");
    expect(email.sent[0]?.html).toContain("<li>Accounts created: 0</li>");
  });
});
