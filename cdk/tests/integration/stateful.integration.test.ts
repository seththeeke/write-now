import {
  CloudFormationClient,
  DescribeStackResourcesCommand,
} from "@aws-sdk/client-cloudformation";
import { DescribeTableCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { describe, expect, it } from "vitest";

/*
 * Read-only: the deployed stage's stateful stack holds its tables, buckets and
 * user pool, with every index ACTIVE (docs/specs/02-infrastructure.md section 9).
 */
const stage = process.env["STAGE"] === "Prod" ? "Prod" : "Test";
const region = process.env["AWS_REGION"] ?? "us-east-1";

async function resources(): Promise<{ type: string; id: string; status: string }[]> {
  const client = new CloudFormationClient({ region });
  const result = await client.send(
    new DescribeStackResourcesCommand({ StackName: `WriteNowStateful-${stage}` }),
  );
  return (result.StackResources ?? []).map((resource) => ({
    type: resource.ResourceType ?? "",
    id: resource.PhysicalResourceId ?? "",
    status: resource.ResourceStatus ?? "",
  }));
}

/* Test holds the legacy-shaped tables from leg INF-2; Prod holds the live ones after the cutover. */
const LEGACY_INDEXES: Record<string, string[]> =
  stage === "Test"
    ? {
        "WriteNow-Account-Test": ["AuthReferenceIndex", "EmailIndex", "UsernameIndex"],
        "WriteNow-Document-Test": ["AccountIdIndex", "AccountLettersIndex", "ReceiverEmailIndex"],
        "WriteNow-Stationery-Test": [],
        "WriteNow-ScheduledShare-Test": ["AccountIdIndex", "ScheduledDateIndex"],
      }
    : { none: [] };

describe(`WriteNowStateful-${stage}`, () => {
  it.skipIf(stage === "Prod").each(Object.entries(LEGACY_INDEXES))(
    "holds %s with every index ACTIVE",
    async (name, indexes) => {
      const { Table } = await new DynamoDBClient({ region }).send(
        new DescribeTableCommand({ TableName: name }),
      );
      expect(Table?.TableStatus).toBe("ACTIVE");
      expect(Table?.StreamSpecification?.StreamViewType).toBe("NEW_AND_OLD_IMAGES");
      const active = (Table?.GlobalSecondaryIndexes ?? [])
        .filter((index) => index.IndexStatus === "ACTIVE")
        .map((index) => index.IndexName)
        .sort();
      expect(active).toEqual(indexes);
    },
  );

  it("holds the Library table with GSI1 active and TTL on ttl", async () => {
    const tables = (await resources()).filter((r) => r.type === "AWS::DynamoDB::Table");
    expect(tables.map((table) => table.id)).toContain(`WriteNow-Library-${stage}`);
    const { Table } = await new DynamoDBClient({ region }).send(
      new DescribeTableCommand({ TableName: `WriteNow-Library-${stage}` }),
    );
    expect(Table?.TableStatus).toBe("ACTIVE");
    expect(Table?.BillingModeSummary?.BillingMode).toBe("PAY_PER_REQUEST");
    expect(
      Table?.GlobalSecondaryIndexes?.map((index) => [index.IndexName, index.IndexStatus]),
    ).toEqual([["GSI1", "ACTIVE"]]);
    expect(Table?.DeletionProtectionEnabled).toBe(stage === "Prod");
  });

  it("holds the attachments bucket, and in Test the stationery bucket", async () => {
    const buckets = (await resources()).filter((r) => r.type === "AWS::S3::Bucket");
    const names = buckets.map((bucket) => bucket.id);
    expect(
      names.some((name) => name.startsWith(`write-now-attachments-${stage.toLowerCase()}-`)),
    ).toBe(true);
    if (stage === "Test") {
      expect(names.some((name) => name.startsWith("write-now-stationery-test-"))).toBe(true);
    }
    const s3 = new S3Client({ region });
    for (const name of names) {
      await expect(s3.send(new HeadBucketCommand({ Bucket: name }))).resolves.toBeDefined();
    }
  });

  it("holds the user pool, its web and ios clients (plus itest in Test), and the admin group", async () => {
    const all = await resources();
    const count = (type: string): number =>
      all.filter((r) => r.type === type && r.status.endsWith("_COMPLETE")).length;
    expect(count("AWS::Cognito::UserPool")).toBe(1);
    expect(count("AWS::Cognito::UserPoolClient")).toBe(stage === "Test" ? 3 : 2);
    expect(count("AWS::Cognito::UserPoolGroup")).toBe(1);
  });
});
