import { Metric } from "aws-cdk-lib/aws-cloudwatch";
import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import {
  Alarm,
  alertTopic,
  SesBounceAlarm,
  TableThrottleAlarm,
} from "../../../lib/constructs/Alarm";
import { Table } from "../../../lib/constructs/Table";
import { findings } from "../../../lib/nag";
import { template, testStack } from "../../testApp";

const ALERTS = Match.objectLike({
  "Fn::Join": ["", Match.arrayWith([Match.stringLikeRegexp(":WriteNow-Alerts$")])],
});

describe("Alarm", () => {
  it("fires above its threshold and notifies the alert topic on alarm and recovery", () => {
    const stack = testStack();
    new Alarm(stack, "Errors", {
      stage: "Test",
      name: "HealthErrors",
      description: "Health errors.",
      metric: new Metric({ namespace: "N", metricName: "M" }),
      threshold: 3,
    });
    template(stack).hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "WriteNow-HealthErrors-Test",
      ComparisonOperator: "GreaterThanThreshold",
      Threshold: 3,
      EvaluationPeriods: 1,
      TreatMissingData: "notBreaching",
      AlarmActions: [ALERTS],
      OKActions: [ALERTS],
    });
    expect(findings(stack)).toEqual([]);
  });

  it("references the alert topic once per stack", () => {
    const stack = testStack();
    expect(alertTopic(stack)).toBe(alertTopic(stack));
  });

  it("alarms on any table throttle and on a 4% SES bounce rate", () => {
    const stack = testStack();
    const library = new Table(stack, "Library", {
      stage: "Prod",
      name: "Library",
      partitionKey: { name: "PK", type: "S" },
    });
    new TableThrottleAlarm(stack, "LibraryAlarm", {
      stage: "Prod",
      table: library.table,
      name: "Library",
    });
    new SesBounceAlarm(stack, "Ses", { stage: "Prod" });
    const t = template(stack);
    t.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "WriteNow-LibraryThrottles-Prod",
      Threshold: 0,
      Metrics: Match.arrayWith([
        Match.objectLike({ Expression: "reads + writes" }),
        Match.objectLike({
          MetricStat: Match.objectLike({
            Metric: Match.objectLike({ MetricName: "ReadThrottleEvents" }),
            Period: 300,
            Stat: "Sum",
          }),
        }),
      ]),
    });
    t.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "WriteNow-SesBounceRate-Prod",
      MetricName: "Reputation.BounceRate",
      Namespace: "AWS/SES",
      Statistic: "Maximum",
      Threshold: 0.04,
    });
  });
});
