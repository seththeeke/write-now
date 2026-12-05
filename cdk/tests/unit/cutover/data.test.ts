import {
  ListStackResourcesCommand,
  DescribeStacksCommand,
  GetTemplateCommand,
} from "@aws-sdk/client-cloudformation";
import {
  CreateBackupCommand,
  DescribeContinuousBackupsCommand,
  DescribeTableCommand,
  ListBackupsCommand,
  UpdateTableCommand,
} from "@aws-sdk/client-dynamodb";
import { HeadBucketCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { beforeEach, describe, expect, it } from "vitest";
import { LEGACY_BUCKET_NAMES, LEGACY_TABLE_NAMES } from "../../../cutover/legacy";
import { backup, indexes, preflight } from "../../../cutover/steps/data";
import { fakeContext, mocks, resetMocks } from "./support";

const liveTable = {
  KeySchema: [{ AttributeName: "id", KeyType: "HASH" as const }],
  BillingModeSummary: { BillingMode: "PAY_PER_REQUEST" as const },
  StreamSpecification: { StreamEnabled: true, StreamViewType: "NEW_AND_OLD_IMAGES" as const },
  ItemCount: 7,
  TableStatus: "ACTIVE" as const,
};

/** The legacy stack retains every table and bucket; both Prod stacks are deployed. */
function healthyStacks(policy = "Retain"): void {
  const names = [...LEGACY_TABLE_NAMES, ...LEGACY_BUCKET_NAMES];
  mocks.cloudformation.on(GetTemplateCommand).resolves({
    TemplateBody: JSON.stringify({
      Resources: Object.fromEntries(
        names.map((_name, index) => [`R${String(index)}`, { Type: "X", DeletionPolicy: policy }]),
      ),
    }),
  });
  mocks.cloudformation.on(ListStackResourcesCommand, { StackName: "WriteNowInfraStack" }).resolves({
    StackResourceSummaries: names.map(
      (name, index) =>
        ({ LogicalResourceId: `R${String(index)}`, PhysicalResourceId: name }) as never,
    ),
  });
  mocks.cloudformation
    .on(ListStackResourcesCommand, { StackName: "WriteNowStateful-Prod" })
    .resolves({
      StackResourceSummaries: [
        {
          ResourceType: "AWS::S3::Bucket",
          PhysicalResourceId: "write-now-attachments-prod-1",
        } as never,
      ],
    });
  mocks.cloudformation
    .on(DescribeStacksCommand)
    .resolves({ Stacks: [{ StackStatus: "UPDATE_COMPLETE" } as never] });
}

describe("data steps", () => {
  beforeEach(resetMocks);

  it("preflight reads the tables, buckets, retention and stacks, and reports item counts", async () => {
    healthyStacks();
    mocks.dynamodb.on(DescribeTableCommand).resolves({ Table: liveTable });
    mocks.dynamodb.on(DescribeContinuousBackupsCommand).resolves({
      ContinuousBackupsDescription: {
        ContinuousBackupsStatus: "ENABLED",
        PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: "ENABLED" },
      },
    });
    mocks.s3.on(HeadBucketCommand).resolves({});
    const context = fakeContext();
    expect(await preflight(context)).toEqual({
      items: Object.fromEntries(LEGACY_TABLE_NAMES.map((name) => [name, 7])),
    });
    expect(context.lines).toContain("AccountTable: 7 items");
    expect(mocks.s3.commandCalls(HeadBucketCommand)).toHaveLength(3);
  });

  it("preflight stops on every difference it finds", async () => {
    healthyStacks("Delete");
    mocks.cloudformation
      .on(DescribeStacksCommand, { StackName: "WriteNowApp-Prod" })
      .rejects(new Error("Stack with id x does not exist"));
    mocks.cloudformation
      .on(DescribeStacksCommand, { StackName: "WriteNowStateful-Prod" })
      .resolves({
        Stacks: [{ StackStatus: "UPDATE_ROLLBACK_COMPLETE" } as never],
      });
    mocks.dynamodb
      .on(DescribeTableCommand)
      .resolves({ Table: { KeySchema: [], StreamSpecification: { StreamEnabled: false } } });
    mocks.dynamodb.on(DescribeContinuousBackupsCommand).resolves({});
    mocks.s3.on(HeadBucketCommand).resolves({});
    const failure = preflight(fakeContext());
    await expect(failure).rejects.toThrow(/AccountTable key is \./);
    await expect(preflight(fakeContext())).rejects.toThrow(
      /not on-demand[\s\S]*stream differs[\s\S]*point-in-time[\s\S]*not retained[\s\S]*ROLLBACK[\s\S]*not deployed/,
    );
    mocks.dynamodb.on(DescribeTableCommand).resolves({});
    await expect(preflight(fakeContext())).rejects.toThrow("has no description");
  });

  it("backup creates each missing backup and writes each bucket listing, after confirmation", async () => {
    healthyStacks();
    mocks.dynamodb.on(ListBackupsCommand).resolves({ BackupSummaries: [] });
    mocks.dynamodb.on(ListBackupsCommand, { TableName: "AccountTable" }).resolves({
      BackupSummaries: [{ BackupName: "cutover-AccountTable-2026-12-20" }],
    });
    mocks.dynamodb.on(CreateBackupCommand).resolves({});
    mocks.s3
      .on(ListObjectsV2Command)
      .resolvesOnce({ Contents: [{ Key: "a" }, {}], NextContinuationToken: "t" })
      .resolves({});
    mocks.s3.on(PutObjectCommand).resolves({});
    const context = fakeContext();
    expect(await backup(context)).toEqual({ day: "2026-12-20" });
    expect(
      mocks.dynamodb.commandCalls(CreateBackupCommand).map((call) => call.args[0].input.BackupName),
    ).toEqual([
      "cutover-DocumentTable-2026-12-20",
      "cutover-StationaryTable-2026-12-20",
      "cutover-ScheduledUpdateTableV2-2026-12-20",
    ]);
    const first = mocks.s3.commandCalls(PutObjectCommand)[0]?.args[0].input;
    expect(first).toMatchObject({
      Bucket: "write-now-attachments-prod-1",
      Key: "cutover/stationary-bucket.json",
      Body: '["a",""]',
    });
    expect(context.confirmed[0]).toBe("backup");
    await expect(backup(fakeContext({ answer: false }))).rejects.toThrow("not confirmed");
    mocks.cloudformation
      .on(ListStackResourcesCommand, { StackName: "WriteNowStateful-Prod" })
      .resolves({});
    await expect(backup(fakeContext())).rejects.toThrow("attachments bucket was not found");
  });

  it("indexes adds the missing indexes one at a time, waits for each, then protects every table", async () => {
    const withIndexes = (names: string[], status = "ACTIVE") => ({
      Table: {
        ...liveTable,
        GlobalSecondaryIndexes: names.map((name) => ({
          IndexName: name,
          IndexStatus: status as never,
        })),
      },
    });
    mocks.dynamodb
      .on(DescribeTableCommand)
      .resolves({ Table: { ...liveTable, DeletionProtectionEnabled: true } });
    mocks.dynamodb
      .on(DescribeTableCommand, { TableName: "AccountTable" })
      .resolvesOnce(withIndexes(["UsernameIndex"]))
      .resolvesOnce(withIndexes(["UsernameIndex"]))
      .resolvesOnce({ Table: liveTable })
      .resolvesOnce(withIndexes(["EmailIndex"], "CREATING"))
      .resolves(withIndexes(["EmailIndex", "AuthReferenceIndex"]));
    mocks.dynamodb
      .on(DescribeTableCommand, { TableName: "DocumentTable" })
      .resolves(withIndexes(["AccountIdIndex", "AccountLettersIndex", "ReceiverEmailIndex"]));
    mocks.dynamodb.on(UpdateTableCommand).resolves({});
    const context = fakeContext();
    const result = await indexes(context);
    expect(result).toEqual({
      added: ["AccountTable/EmailIndex", "AccountTable/AuthReferenceIndex"],
      protected: ["AccountTable", "DocumentTable"],
    });
    const updates = mocks.dynamodb
      .commandCalls(UpdateTableCommand)
      .map((call) => call.args[0].input);
    expect(updates[0]?.GlobalSecondaryIndexUpdates?.[0]?.Create).toMatchObject({
      IndexName: "EmailIndex",
      KeySchema: [{ AttributeName: "email", KeyType: "HASH" }],
      Projection: { ProjectionType: "ALL" },
    });
    expect(updates[2]).toEqual({ TableName: "AccountTable", DeletionProtectionEnabled: true });
  });

  it("indexes does nothing when every index and protection is in place, and sends sort keys and projections", async () => {
    const all = [
      "UsernameIndex",
      "EmailIndex",
      "AuthReferenceIndex",
      "AccountIdIndex",
      "AccountLettersIndex",
      "ReceiverEmailIndex",
    ];
    mocks.dynamodb.on(DescribeTableCommand).resolves({
      Table: {
        ...liveTable,
        DeletionProtectionEnabled: true,
        GlobalSecondaryIndexes: all.map((IndexName) => ({ IndexName, IndexStatus: "ACTIVE" })),
      },
    });
    expect(await indexes(fakeContext())).toEqual({ added: [] });
    resetMocks();
    mocks.dynamodb.on(DescribeTableCommand).resolves({
      Table: {
        ...liveTable,
        DeletionProtectionEnabled: true,
        GlobalSecondaryIndexes: all
          .filter((name) => name !== "ReceiverEmailIndex")
          .map((IndexName) => ({ IndexName, IndexStatus: "ACTIVE" })),
      },
    });
    mocks.dynamodb
      .on(DescribeTableCommand, { TableName: "DocumentTable" })
      .resolvesOnce({ Table: { ...liveTable, GlobalSecondaryIndexes: [] } })
      .resolvesOnce({ Table: { ...liveTable, DeletionProtectionEnabled: true } })
      .resolves({
        Table: {
          ...liveTable,
          DeletionProtectionEnabled: true,
          GlobalSecondaryIndexes: all.map((IndexName) => ({ IndexName, IndexStatus: "ACTIVE" })),
        },
      });
    mocks.dynamodb.on(UpdateTableCommand).resolves({});
    await indexes(fakeContext());
    const create = mocks.dynamodb.commandCalls(UpdateTableCommand).at(-1)?.args[0].input
      .GlobalSecondaryIndexUpdates?.[0]?.Create;
    expect(create?.KeySchema?.[1]).toEqual({ AttributeName: "sentTimestamp", KeyType: "RANGE" });
    expect(create?.Projection?.ProjectionType).toBe("INCLUDE");
  });
});
