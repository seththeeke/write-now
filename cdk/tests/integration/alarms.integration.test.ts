import { CloudWatchClient, DescribeAlarmsCommand } from "@aws-sdk/client-cloudwatch";
import { describe, expect, it } from "vitest";

/* Read-only: the stage's operational alarms exist and notify the alert topic (docs/specs/02-infrastructure.md section 6). */
const stage = process.env["STAGE"] === "Prod" ? "Prod" : "Test";
const region = process.env["AWS_REGION"] ?? "us-east-1";

describe(`WriteNow alarms in ${stage}`, () => {
  it("cover the API, the health bundle and every table, notifying WriteNow-Alerts", async () => {
    const names = [
      "Api5xx",
      "HealthErrors",
      "HealthDuration",
      "LibraryThrottles",
      ...(stage === "Test"
        ? [
            "AccountThrottles",
            "DocumentThrottles",
            "StationeryThrottles",
            "ScheduledShareThrottles",
          ]
        : ["SesBounceRate"]),
    ].map((name) => `WriteNow-${name}-${stage}`);
    const { MetricAlarms } = await new CloudWatchClient({ region }).send(
      new DescribeAlarmsCommand({ AlarmNames: names }),
    );
    expect((MetricAlarms ?? []).map((alarm) => alarm.AlarmName).sort()).toEqual([...names].sort());
    for (const alarm of MetricAlarms ?? []) {
      expect(alarm.AlarmActions?.[0]).toMatch(/:WriteNow-Alerts$/);
    }
  });
});
