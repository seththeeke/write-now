import { Duration } from "aws-cdk-lib";
import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { Function } from "../../../lib/constructs/Function";
import { template, testStack } from "../../testApp";

describe("Function", () => {
  it("applies the project Lambda defaults", () => {
    const stack = testStack();
    const fn = new Function(stack, "Health", {
      stage: "Test",
      name: "Health",
      entry: "controller/web-api/health/handler.ts",
      description: "GET /v1/health",
    });
    const t = template(stack);
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Health-Test",
      Runtime: "nodejs22.x",
      Architectures: ["arm64"],
      Handler: "index.handler",
      MemorySize: 256,
      Timeout: 10,
      LoggingConfig: Match.objectLike({ LogFormat: "JSON" }),
      Environment: { Variables: { STAGE: "TEST", NODE_OPTIONS: "--enable-source-maps" } },
    });
    t.hasResourceProperties("AWS::Logs::LogGroup", {
      LogGroupName: "/aws/lambda/WriteNow-Health-Test",
      RetentionInDays: 14,
    });
    expect(fn.logGroup).toBeDefined();
  });

  it("accepts environment, memory and timeout overrides in Prod", () => {
    const stack = testStack();
    new Function(stack, "Health", {
      stage: "Prod",
      name: "Health",
      entry: "controller/web-api/health/handler.ts",
      description: "GET /v1/health",
      environment: { EXTRA: "1" },
      memorySize: 512,
      timeout: Duration.seconds(29),
    });
    template(stack).hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Health-Prod",
      MemorySize: 512,
      Timeout: 29,
      Environment: { Variables: Match.objectLike({ STAGE: "PROD", EXTRA: "1" }) },
    });
  });

  it("alarms on more than 3 errors and on p95 duration above 80% of the timeout", () => {
    const stack = testStack();
    new Function(stack, "Letters", {
      stage: "Prod",
      name: "Letters",
      entry: "controller/web-api/health/handler.ts",
      description: "Letters",
      timeout: Duration.seconds(20),
    });
    const t = template(stack);
    t.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "WriteNow-LettersErrors-Prod",
      MetricName: "Errors",
      Statistic: "Sum",
      Period: 300,
      Threshold: 3,
    });
    t.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "WriteNow-LettersDuration-Prod",
      MetricName: "Duration",
      ExtendedStatistic: "p95",
      Threshold: 16000,
      EvaluationPeriods: 3,
    });
  });
});
