import { Stack } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { SupportMailForwarder } from "../../../lib/constructs/SupportMailForwarder";
import { findings } from "../../../lib/nag";
import { testApp } from "../../testApp";

function build() {
  const stack = new Stack(testApp(), "Stack", {
    env: { account: "000000000000", region: "us-east-1" },
  });
  new SupportMailForwarder(stack, "SupportMail", {
    stage: "Prod",
    emailDomain: "writenow.social",
    forwardTo: "owner@example.com",
  });
  return { stack, t: Template.fromStack(stack) };
}

describe("SupportMailForwarder", () => {
  it("runs the supportMail controller with the owner's address and the bucket", () => {
    build().t.hasResourceProperties("AWS::Lambda::Function", {
      FunctionName: "WriteNow-SupportMail-Prod",
      MemorySize: 512,
      Timeout: 60,
      Environment: {
        Variables: Match.objectLike({
          SUPPORT_FORWARD_TO: "owner@example.com",
          SUPPORT_MAIL_BUCKET: "write-now-support-email-bucket",
        }),
      },
    });
  });

  it("subscribes to the hand-built topic without owning it", () => {
    const { t } = build();
    t.resourceCountIs("AWS::SNS::Topic", 0);
    t.hasResourceProperties("AWS::SNS::Subscription", {
      Protocol: "lambda",
      TopicArn: "arn:aws:sns:us-east-1:000000000000:SupportEmailForwardingTopic",
    });
    t.hasResourceProperties("AWS::Lambda::Permission", {
      Principal: "sns.amazonaws.com",
      SourceArn: "arn:aws:sns:us-east-1:000000000000:SupportEmailForwardingTopic",
    });
    t.resourceCountIs("AWS::S3::Bucket", 0);
  });

  it("grants sending from the domain and reading stored messages only", () => {
    const { t } = build();
    const statements = JSON.stringify(t.findResources("AWS::IAM::Policy"));
    expect(statements).toContain("arn:aws:s3:::write-now-support-email-bucket/*");
    expect(statements).toContain("identity/writenow.social");
    expect(statements).not.toContain("s3:PutObject");
    expect(statements).not.toContain("s3:DeleteObject");
  });

  it("retries twice, then keeps the event in a dead-letter queue with an alarm", () => {
    const { t } = build();
    t.hasResourceProperties("AWS::Lambda::EventInvokeConfig", {
      MaximumRetryAttempts: 2,
      DestinationConfig: { OnFailure: { Destination: Match.anyValue() } },
    });
    t.hasResourceProperties("AWS::SQS::Queue", {
      QueueName: "WriteNow-SupportMailDLQ-Prod",
      SqsManagedSseEnabled: true,
    });
    t.hasResourceProperties("AWS::CloudWatch::Alarm", {
      AlarmName: "WriteNow-SupportMailDeadLetters-Prod",
      Threshold: 0,
    });
  });

  it("passes cdk-nag", () => {
    expect(findings(build().stack)).toEqual([]);
  });
});
