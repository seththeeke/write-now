import {
  CreateBackupCommand,
  DescribeContinuousBackupsCommand,
  DescribeTableCommand,
  ListBackupsCommand,
  UpdateTableCommand,
  type TableDescription,
} from "@aws-sdk/client-dynamodb";
import { HeadBucketCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { LIVE_LEGACY } from "../../lib/legacyBuckets";
import { confirmOrStop, waitFor, type CutoverContext, type StepResult } from "../context";
import { indexDefinition, LEGACY_BUCKET_NAMES, LEGACY_TABLE_NAMES, NEW_INDEXES } from "../legacy";
import { attachmentsBucket, deletionPolicies, stackStatus } from "./stacks";

const describe = async (context: CutoverContext, name: string): Promise<TableDescription> => {
  const result = await context.clients.dynamodb.send(new DescribeTableCommand({ TableName: name }));
  if (result.Table === undefined) throw new Error(`${name} has no description.`);
  return result.Table;
};

/** Step 1, read-only: the legacy resources, their retention, both Prod stacks, and the live settings the import expects. */
export async function preflight(context: CutoverContext): Promise<StepResult> {
  const problems: string[] = [];
  const items: Record<string, number> = {};
  for (const name of LEGACY_TABLE_NAMES) {
    const table = await describe(context, name);
    items[name] = table.ItemCount ?? 0;
    const key = table.KeySchema?.map(
      (part) => `${part.AttributeName ?? ""}:${part.KeyType ?? ""}`,
    ).join(",");
    if (key !== "id:HASH") problems.push(`${name} key is ${key ?? "missing"}.`);
    if (table.BillingModeSummary?.BillingMode !== LIVE_LEGACY.tables.billingMode)
      problems.push(`${name} is not on-demand.`);
    if (table.StreamSpecification?.StreamViewType !== LIVE_LEGACY.tables.streamViewType)
      problems.push(`${name} stream differs.`);
    const backups = await context.clients.dynamodb.send(
      new DescribeContinuousBackupsCommand({ TableName: name }),
    );
    const pitr =
      backups.ContinuousBackupsDescription?.PointInTimeRecoveryDescription
        ?.PointInTimeRecoveryStatus;
    if (pitr !== "ENABLED") problems.push(`${name} has point-in-time recovery off.`);
  }
  for (const bucket of LEGACY_BUCKET_NAMES)
    await context.clients.s3.send(new HeadBucketCommand({ Bucket: bucket }));
  const policies = await deletionPolicies(context);
  for (const name of [...LEGACY_TABLE_NAMES, ...LEGACY_BUCKET_NAMES]) {
    if (policies.get(name) !== "Retain")
      problems.push(`${name} is not retained by the legacy stack.`);
  }
  for (const stack of ["WriteNowStateful-Prod", "WriteNowApp-Prod"]) {
    const status = await stackStatus(context, stack);
    if (status === undefined || !status.endsWith("_COMPLETE") || status.includes("ROLLBACK")) {
      problems.push(`${stack} is ${status ?? "not deployed"}.`);
    }
  }
  for (const [name, count] of Object.entries(items)) context.log(`${name}: ${String(count)} items`);
  if (problems.length > 0) throw new Error(`Preflight found problems:\n${problems.join("\n")}`);
  return { items };
}

/** Step 2: an on-demand backup of each table and an object listing of each bucket. */
export async function backup(context: CutoverContext): Promise<StepResult> {
  const day = context.now().toISOString().slice(0, 10);
  const target = await attachmentsBucket(context);
  await confirmOrStop(context, "backup", [
    ...LEGACY_TABLE_NAMES.map((name) => `Create backup cutover-${name}-${day}`),
    ...LEGACY_BUCKET_NAMES.map((name) => `Write s3://${target}/cutover/${name}.json`),
  ]);
  for (const name of LEGACY_TABLE_NAMES) {
    const backupName = `cutover-${name}-${day}`;
    const existing = await context.clients.dynamodb.send(
      new ListBackupsCommand({ TableName: name }),
    );
    if (existing.BackupSummaries?.some((summary) => summary.BackupName === backupName) === true)
      continue;
    await context.clients.dynamodb.send(
      new CreateBackupCommand({ TableName: name, BackupName: backupName }),
    );
  }
  for (const bucket of LEGACY_BUCKET_NAMES) {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const page = await context.clients.s3.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          ...(token === undefined ? {} : { ContinuationToken: token }),
        }),
      );
      keys.push(...(page.Contents ?? []).map((object) => object.Key ?? ""));
      token = page.NextContinuationToken;
    } while (token !== undefined);
    await context.clients.s3.send(
      new PutObjectCommand({
        Bucket: target,
        Key: `cutover/${bucket}.json`,
        Body: JSON.stringify(keys),
        ContentType: "application/json",
      }),
    );
    context.log(`${bucket}: ${String(keys.length)} objects listed`);
  }
  return { day };
}

/** Step 3: the four new indexes one at a time, each waited to ACTIVE, then deletion protection on all four tables. */
export async function indexes(context: CutoverContext): Promise<StepResult> {
  const missing: { table: string; index: string }[] = [];
  for (const wanted of NEW_INDEXES) {
    const table = await describe(context, wanted.table);
    if (!(table.GlobalSecondaryIndexes ?? []).some((index) => index.IndexName === wanted.index))
      missing.push(wanted);
  }
  const unprotected: string[] = [];
  for (const name of LEGACY_TABLE_NAMES) {
    if ((await describe(context, name)).DeletionProtectionEnabled !== true) unprotected.push(name);
  }
  if (missing.length === 0 && unprotected.length === 0) return { added: [] };
  await confirmOrStop(context, "indexes", [
    ...missing.map((wanted) => `Add ${wanted.index} to ${wanted.table}`),
    ...unprotected.map((name) => `Turn on deletion protection for ${name}`),
  ]);
  for (const wanted of missing) {
    const index = indexDefinition(wanted.table, wanted.index);
    const keys = [index.partitionKey, ...(index.sortKey === undefined ? [] : [index.sortKey])];
    await context.clients.dynamodb.send(
      new UpdateTableCommand({
        TableName: wanted.table,
        AttributeDefinitions: keys.map((key) => ({
          AttributeName: key.name,
          AttributeType: key.type,
        })),
        GlobalSecondaryIndexUpdates: [
          {
            Create: {
              IndexName: index.name,
              KeySchema: [
                { AttributeName: index.partitionKey.name, KeyType: "HASH" },
                ...(index.sortKey === undefined
                  ? []
                  : [{ AttributeName: index.sortKey.name, KeyType: "RANGE" as const }]),
              ],
              Projection:
                index.include === undefined
                  ? { ProjectionType: "ALL" }
                  : { ProjectionType: "INCLUDE", NonKeyAttributes: index.include },
            },
          },
        ],
      }),
    );
    await waitFor(context, `${wanted.index} on ${wanted.table}`, async () => {
      const table = await describe(context, wanted.table);
      const status = table.GlobalSecondaryIndexes?.find(
        (candidate) => candidate.IndexName === wanted.index,
      )?.IndexStatus;
      return status === "ACTIVE" && table.TableStatus === "ACTIVE";
    });
    context.log(`${wanted.index} on ${wanted.table} is ACTIVE`);
  }
  for (const name of unprotected) {
    await context.clients.dynamodb.send(
      new UpdateTableCommand({ TableName: name, DeletionProtectionEnabled: true }),
    );
  }
  return {
    added: missing.map((wanted) => `${wanted.table}/${wanted.index}`),
    protected: unprotected,
  };
}
