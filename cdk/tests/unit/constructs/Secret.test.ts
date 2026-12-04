import { Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { Secret } from "../../../lib/constructs/Secret";
import { findings } from "../../../lib/nag";
import { template, testStack } from "../../testApp";

describe("Secret", () => {
  it("is stage-named, retained, names its runbook and grants read", () => {
    const stack = testStack();
    const secret = new Secret(stack, "Apns", {
      stage: "Test",
      name: "ApnsKey",
      description: "The APNs signing key.",
      runbook: "docs/runbooks/apple-developer.md",
    });
    const role = new Role(stack, "Reader", {
      assumedBy: new ServicePrincipal("lambda.amazonaws.com"),
    });
    secret.grantRead(role);
    const t = template(stack);
    t.hasResource("AWS::SecretsManager::Secret", {
      DeletionPolicy: "Retain",
      Properties: Match.objectLike({
        Name: "WriteNow-ApnsKey-Test",
        Description: Match.stringLikeRegexp("docs/runbooks/apple-developer.md"),
      }),
    });
    t.hasResourceProperties("AWS::IAM::Policy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: ["secretsmanager:DescribeSecret", "secretsmanager:GetSecretValue"],
          }),
        ]),
      },
    });
    expect(findings(secret)).toEqual([]);
  });
});
