import { describe, expect, it, vi } from "vitest";
import {
  deployedWeeklyStats,
  handler,
} from "../../../../src/controller/scheduled/weeklyStats/handler";
import { createRecordingEmailSender } from "../../../../src/service/email/emailSender";
import { createWeeklyStats } from "../../../../src/service/stats/weeklyStats";

describe("weeklyStats job", () => {
  it("needs the Library table and the alert address", async () => {
    expect(() => deployedWeeklyStats({})).toThrow("LIBRARY_TABLE is not set.");
    expect(() => deployedWeeklyStats({ LIBRARY_TABLE: "t" })).toThrow("ALERT_EMAIL is not set.");
    expect(
      deployedWeeklyStats({ LIBRARY_TABLE: "t", ALERT_EMAIL: "a@example.test" }),
    ).toHaveProperty("send");
    vi.stubEnv("LIBRARY_TABLE", "");
    await expect(handler()).rejects.toThrow("LIBRARY_TABLE is not set.");
    vi.unstubAllEnvs();
  });

  it("sends an email even for a week without days", async () => {
    const email = createRecordingEmailSender();
    const stats = { daily: () => Promise.resolve([]), totals: vi.fn(), record: vi.fn() };
    await createWeeklyStats({ stats, email, to: "a@example.test" }).send();
    expect(email.sent[0]?.subject).toBe("WriteNow week of  to ");
  });
});
