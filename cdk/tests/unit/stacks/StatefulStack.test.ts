import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { findings } from "../../../lib/nag";
import { StatefulStack } from "../../../lib/stacks/StatefulStack";
import { template, TEST_DOMAIN, testApp } from "../../testApp";

const statefulStack = (stage: "Test" | "Prod"): StatefulStack =>
  new StatefulStack(testApp(), "Stateful", {
    stackName: `WriteNowStateful-${stage}`,
    stage,
    env: { region: "us-east-1" },
  });

describe("StatefulStack", () => {
  it.each([
    ["Test", false],
    ["Prod", true],
  ] as const)(
    "in %s holds the marker, Library table and user pool; termination protection %s",
    (stage, prod) => {
      const stack = statefulStack(stage);
      expect(stack.terminationProtection).toBe(prod);
      const t = template(stack);
      t.hasResourceProperties("AWS::SSM::Parameter", {
        Name: `/write-now/${stage.toLowerCase()}/stateful-stack`,
      });
      t.hasResourceProperties("AWS::DynamoDB::Table", {
        TableName: `WriteNow-Library-${stage}`,
        TimeToLiveSpecification: { AttributeName: "ttl", Enabled: true },
      });
      t.hasResourceProperties("AWS::Cognito::UserPool", {
        UserPoolName: `WriteNow-Users-${stage}`,
      });
      expect(findings(stack)).toEqual([]);
    },
  );

  it("gives Test a stationery bucket, and Prod none until its legacy bucket is imported", () => {
    const test = statefulStack("Test");
    const prod = statefulStack("Prod");
    template(test).resourceCountIs("AWS::S3::Bucket", 2);
    template(prod).resourceCountIs("AWS::S3::Bucket", 1);
    expect(test.stationery).toBeDefined();
    expect(prod.stationery).toBeUndefined();
  });

  it("lets the stage's site post uploads to the attachments bucket, and no origin without a domain", () => {
    const withDomain = new StatefulStack(testApp(), "Stateful", {
      stage: "Test",
      domain: TEST_DOMAIN,
      env: { region: "us-east-1" },
    });
    template(withDomain).hasResourceProperties("AWS::S3::Bucket", {
      CorsConfiguration: {
        CorsRules: [
          Match.objectLike({
            AllowedMethods: ["POST", "GET"],
            AllowedOrigins: ["https://test.writenow.social"],
          }),
        ],
      },
    });
    const bare = new StatefulStack(testApp(), "Stateful", {
      stage: "Test",
      domain: null,
      env: { region: "us-east-1" },
    });
    expect(JSON.stringify(template(bare).findResources("AWS::S3::Bucket"))).not.toContain(
      "CorsConfiguration",
    );
  });

  it("gives Test the four legacy-shaped tables, and Prod none until their import", () => {
    const test = template(statefulStack("Test"));
    for (const [name, indexes] of [
      ["WriteNow-Account-Test", ["UsernameIndex", "EmailIndex", "AuthReferenceIndex"]],
      ["WriteNow-Document-Test", ["AccountIdIndex", "AccountLettersIndex", "ReceiverEmailIndex"]],
      ["WriteNow-ScheduledShare-Test", ["ScheduledDateIndex", "AccountIdIndex"]],
    ] as const) {
      test.hasResourceProperties("AWS::DynamoDB::Table", {
        TableName: name,
        KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
        StreamSpecification: { StreamViewType: "NEW_AND_OLD_IMAGES" },
        GlobalSecondaryIndexes: indexes.map((index) => Match.objectLike({ IndexName: index })),
      });
    }
    test.hasResourceProperties("AWS::DynamoDB::Table", {
      TableName: "WriteNow-Stationery-Test",
      GlobalSecondaryIndexes: Match.absent(),
    });
    template(statefulStack("Prod")).resourceCountIs("AWS::DynamoDB::Table", 1);
    expect(statefulStack("Prod").legacy).toEqual({});
  });

  it("names its verification targets by physical name", () => {
    const targets = statefulStack("Test").verificationTargets();
    expect(targets.stackName).toBe("WriteNowStateful-Test");
    expect(targets.tables).toEqual([
      "WriteNow-Library-Test",
      "WriteNow-Account-Test",
      "WriteNow-Document-Test",
      "WriteNow-Stationery-Test",
      "WriteNow-ScheduledShare-Test",
    ]);
    expect(targets.buckets).toHaveLength(2);
    expect(statefulStack("Prod").verificationTargets().buckets).toHaveLength(1);
    const owned = new StatefulStack(testApp(), "Owned", {
      stage: "Prod",
      env: { region: "us-east-1" },
      prodLegacy: "owned",
    });
    expect(owned.verificationTargets().buckets).toEqual([
      expect.stringMatching(/^write-now-attachments-prod-/),
      "stationary-bucket",
      "write-now-qr-code-bucket",
      "write-now-import-letter-bucket",
    ]);
  });

  it("outputs the pool id, and in Test the itest client for integration users", () => {
    const test = statefulStack("Test");
    const prod = statefulStack("Prod");
    expect(test.itestClientIdOutput).toBeDefined();
    expect(prod.itestClientIdOutput).toBeUndefined();
    expect(test.verificationTargets().createsUsers).toBe(true);
    expect(prod.verificationTargets().createsUsers).toBe(false);
    template(test).hasOutput("UserPoolId", {});
    template(test).hasOutput("ItestClientId", {});
  });
});
