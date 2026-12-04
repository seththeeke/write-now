import { Template } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { StatefulStack } from "../../../lib/stacks/StatefulStack";
import { testApp } from "../../testApp";

/*
 * The stateful guard (docs/specs/02-infrastructure.md section 2.1 rule 1). Every
 * table, bucket and user pool deployed to a stage is listed here with its logical
 * id, physical name and keys. A change to any of them makes CloudFormation replace
 * the resource, so this test fails. New resources are appended; entries are never
 * edited or removed without an approved spec change.
 */
interface Guarded {
  logicalId: string;
  type: string;
  name: string;
  keys?: string[];
}

const ACCOUNT_SUFFIX = "<account>";

const DEPLOYED: Record<"Test" | "Prod", Guarded[]> = {
  Test: [
    {
      logicalId: "LibraryTableDD80DB24",
      type: "AWS::DynamoDB::Table",
      name: "WriteNow-Library-Test",
      keys: ["PK:HASH", "SK:RANGE"],
    },
    {
      logicalId: "AttachmentsBucket134755D7",
      type: "AWS::S3::Bucket",
      name: "write-now-attachments-test-<account>",
    },
    {
      logicalId: "StationeryBucketA5B85FB9",
      type: "AWS::S3::Bucket",
      name: "write-now-stationery-test-<account>",
    },
    { logicalId: "UserPoolDAD9161D", type: "AWS::Cognito::UserPool", name: "WriteNow-Users-Test" },
    ...(
      [
        ["AccountTable36566732", "WriteNow-Account-Test"],
        ["DocumentTableE88AFB8E", "WriteNow-Document-Test"],
        ["StationeryTable76315C59", "WriteNow-Stationery-Test"],
        ["ScheduledShareTableB50EA21D", "WriteNow-ScheduledShare-Test"],
      ] as const
    ).map(([logicalId, name]) => ({
      logicalId,
      type: "AWS::DynamoDB::Table",
      name,
      keys: ["id:HASH"],
    })),
  ],
  Prod: [
    {
      logicalId: "LibraryTableDD80DB24",
      type: "AWS::DynamoDB::Table",
      name: "WriteNow-Library-Prod",
      keys: ["PK:HASH", "SK:RANGE"],
    },
    {
      logicalId: "AttachmentsBucket134755D7",
      type: "AWS::S3::Bucket",
      name: "write-now-attachments-prod-<account>",
    },
    { logicalId: "UserPoolDAD9161D", type: "AWS::Cognito::UserPool", name: "WriteNow-Users-Prod" },
  ],
};

interface Resource {
  Type: string;
  DeletionPolicy?: string;
  UpdateReplacePolicy?: string;
  Properties: Record<string, unknown>;
}

/** A physical name with the account reference written as `<account>`. */
function physicalName(properties: Record<string, unknown>): string {
  const name = properties["TableName"] ?? properties["BucketName"] ?? properties["UserPoolName"];
  if (typeof name === "string") return name;
  const [, parts] = (name as { "Fn::Join": [string, unknown[]] })["Fn::Join"];
  return parts.map((part) => (typeof part === "string" ? part : ACCOUNT_SUFFIX)).join("");
}

function keys(properties: Record<string, unknown>): string[] | undefined {
  const schema = properties["KeySchema"] as
    { AttributeName: string; KeyType: string }[] | undefined;
  return schema?.map((key) => `${key.AttributeName}:${key.KeyType}`);
}

describe("stateful guard", () => {
  it.each(["Test", "Prod"] as const)(
    "keeps every %s table, bucket and pool unreplaced and retained",
    (stage) => {
      const stack = new StatefulStack(testApp(), "Stateful", {
        stackName: `WriteNowStateful-${stage}`,
        stage,
        env: { region: "us-east-1" },
      });
      const resources = Template.fromStack(stack).toJSON()["Resources"] as Record<string, Resource>;
      const guarded = Object.entries(resources)
        .filter(([, resource]) =>
          ["AWS::DynamoDB::Table", "AWS::S3::Bucket", "AWS::Cognito::UserPool"].includes(
            resource.Type,
          ),
        )
        .map(([logicalId, resource]) => {
          expect(resource.DeletionPolicy, logicalId).toBe("Retain");
          expect(resource.UpdateReplacePolicy, logicalId).toBe("Retain");
          const tableKeys = keys(resource.Properties);
          return {
            logicalId,
            type: resource.Type,
            name: physicalName(resource.Properties),
            ...(tableKeys === undefined ? {} : { keys: tableKeys }),
          };
        });
      for (const entry of DEPLOYED[stage]) {
        expect(guarded, `${entry.logicalId} changed or disappeared`).toContainEqual(entry);
      }
    },
  );
});
