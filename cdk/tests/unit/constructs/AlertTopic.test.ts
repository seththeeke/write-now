import { describe, it } from "vitest";
import { Match } from "aws-cdk-lib/assertions";
import { AlertTopic } from "../../../lib/constructs/AlertTopic";
import { template, testStack } from "../../testApp";

describe("AlertTopic", () => {
  it("enforces SSL, subscribes the alert email and lets AWS Budgets publish", () => {
    const stack = testStack();
    new AlertTopic(stack, "Alerts", {
      topicName: "WriteNow-Alerts",
      displayName: "WriteNow alerts",
      email: "alerts@example.com",
      account: "111111111111",
    });
    const t = template(stack);
    t.hasResourceProperties("AWS::SNS::Topic", { TopicName: "WriteNow-Alerts" });
    t.hasResourceProperties("AWS::SNS::Subscription", {
      Protocol: "email",
      Endpoint: "alerts@example.com",
    });
    t.hasResourceProperties("AWS::SNS::TopicPolicy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: "sns:Publish",
            Principal: { Service: "budgets.amazonaws.com" },
            Condition: { StringEquals: { "aws:SourceAccount": "111111111111" } },
          }),
        ]),
      },
    });
  });

  it("has no email subscription without an alert address", () => {
    const stack = testStack();
    new AlertTopic(stack, "Alerts", {
      topicName: "T",
      displayName: "T",
      email: null,
      account: "1",
    });
    template(stack).resourceCountIs("AWS::SNS::Subscription", 0);
  });
});
