import { describe, expect, it } from "vitest";
import { findings } from "../../../lib/nag";
import { StatefulStack } from "../../../lib/stacks/StatefulStack";
import { template, testApp } from "../../testApp";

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

  it("names its verification targets by physical name", () => {
    const targets = statefulStack("Test").verificationTargets();
    expect(targets.stackName).toBe("WriteNowStateful-Test");
    expect(targets.tables).toEqual(["WriteNow-Library-Test"]);
    expect(targets.buckets).toHaveLength(2);
    expect(statefulStack("Prod").verificationTargets().buckets).toHaveLength(1);
  });
});
