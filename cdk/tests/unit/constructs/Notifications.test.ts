import { Stack } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { Function } from "../../../lib/constructs/Function";
import { Notifications } from "../../../lib/constructs/Notifications";
import { Table } from "../../../lib/constructs/Table";
import { findings } from "../../../lib/nag";
import { testApp } from "../../testApp";

function build() {
  const stack = new Stack(testApp(), "Stack", {
    env: { account: "000000000000", region: "us-east-1" },
  });
  const table = (name: string) =>
    new Table(stack, name, { stage: "Test", name, partitionKey: { name: "id", type: "S" } });
  const notifications = new Notifications(stack, "Notifications", {
    stage: "Test",
    tables: { account: table("Account"), letter: table("Document"), library: table("Library") },
    emailDomain: "writenow.social",
  });
  const publisher = new Function(stack, "Publisher", {
    stage: "Test",
    name: "Letters",
    entry: "controller/web-api/letters/handler.ts",
    description: "Publishes",
  });
  notifications.connectPublisher(publisher);
  return { stack, t: Template.fromStack(stack) };
}

describe("Notifications", () => {
  it("feeds an encrypted topic into a queue with a dead-letter queue and its alarm", () => {
    const { t } = build();
    t.hasResourceProperties("AWS::SNS::Topic", {
      TopicName: "WriteNow-Events-Test",
      KmsMasterKeyId: Match.anyValue(),
    });
    t.hasResourceProperties("AWS::SQS::Queue", {
      QueueName: "WriteNow-Notifications-Test",
      SqsManagedSseEnabled: true,
      VisibilityTimeout: 180,
      RedrivePolicy: Match.objectLike({ maxReceiveCount: 3 }),
    });
    t.hasResourceProperties("AWS::SQS::Queue", {
      QueueName: "WriteNow-NotificationsDLQ-Test",
      MessageRetentionPeriod: 1209600,
    });
    t.hasResourceProperties("AWS::SNS::Subscription", {
      Protocol: "sqs",
      RawMessageDelivery: true,
    });
    t.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "WriteNow-NotificationsDeadLetters-Test",
      Threshold: 0,
    });
  });

  it("consumes ten at a time with partial failures, sends from the domain, and lets publishers publish", () => {
    const { t, stack } = build();
    t.hasResourceProperties("AWS::Lambda::EventSourceMapping", {
      BatchSize: 10,
      FunctionResponseTypes: ["ReportBatchItemFailures"],
    });
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Notifications-Test",
      Environment: { Variables: Match.objectLike({ LIBRARY_TABLE: Match.anyValue() }) },
    });
    t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-Letters-Test",
      Environment: { Variables: Match.objectLike({ EVENTS_TOPIC_ARN: Match.anyValue() }) },
    });
    const policies = JSON.stringify(t.findResources("AWS::IAM::Policy"));
    expect(policies).toContain("ses:SendEmail");
    expect(policies).toContain(":identity/writenow.social");
    expect(policies).toContain("sns:Publish");
    expect(findings(stack)).toEqual([]);
  });
});
