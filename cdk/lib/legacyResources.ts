import { Stack } from "aws-cdk-lib";
import type { CfnBucket } from "aws-cdk-lib/aws-s3";
import type { CfnTable } from "aws-cdk-lib/aws-dynamodb";
import type { Construct } from "constructs";
import type { StageName } from "./config";
import { Bucket } from "./constructs/Bucket";
import { ImportedBucket } from "./constructs/ImportedBucket";
import { Table } from "./constructs/Table";
import { LEGACY_BUCKETS, type LegacyBucketId } from "./legacyBuckets";
import { LEGACY_TABLES, legacyTableProps, type LegacyTableId } from "./legacyTables";

/**
 * How a stage's stateful stack holds the legacy resources: Test creates the
 * tables new (`owned`, no legacy buckets); Prod holds none before the cutover
 * (`absent`), synthesizes them for the resource import with context
 * `importLegacy=true` (`import`), and manages them once `PROD_CUTOVER_COMPLETE`
 * is set (`owned`).
 */
export type LegacyMode = "absent" | "import" | "owned";

export interface LegacyResources {
  tables: Partial<Record<LegacyTableId, Table>>;
  buckets: Partial<Record<LegacyBucketId, Bucket>>;
  /** The resource mapping the import reads: logical id to physical identifier. */
  importMapping: Record<string, { TableName: string } | { BucketName: string }>;
}

const TABLE_IDS: Record<LegacyTableId, string> = {
  Account: "AccountTable",
  Document: "DocumentTable",
  Stationery: "StationeryTable",
  ScheduledShare: "ScheduledShareTable",
};

export function addLegacyResources(
  scope: Construct,
  stage: StageName,
  mode: LegacyMode,
): LegacyResources {
  const resources: LegacyResources = { tables: {}, buckets: {}, importMapping: {} };
  if (mode === "absent") return resources;
  const stack = Stack.of(scope);
  for (const id of Object.keys(TABLE_IDS) as LegacyTableId[]) {
    const table = new Table(scope, TABLE_IDS[id], legacyTableProps(id, stage));
    resources.tables[id] = table;
    resources.importMapping[stack.getLogicalId(table.table.node.defaultChild as CfnTable)] = {
      TableName: table.tableName,
    };
  }
  if (stage !== "Prod") return resources;
  for (const id of Object.keys(LEGACY_BUCKETS) as LegacyBucketId[]) {
    const legacy = LEGACY_BUCKETS[id];
    if (mode === "import") {
      const imported = new ImportedBucket(scope, legacy.constructId, { bucketName: legacy.name });
      resources.importMapping[stack.getLogicalId(imported.resource)] = { BucketName: legacy.name };
      continue;
    }
    const bucket = new Bucket(scope, legacy.constructId, {
      stage,
      name: legacy.constructId,
      importedName: legacy.name,
      legacyPublicRead: true,
      cloudFrontReadPrefixes: legacy.cloudFrontReadPrefixes,
    });
    resources.buckets[id] = bucket;
    resources.importMapping[stack.getLogicalId(bucket.bucket.node.defaultChild as CfnBucket)] = {
      BucketName: legacy.name,
    };
  }
  return resources;
}

/** The legacy Prod table names, for checks that the mapping names every one. */
export const LEGACY_PROD_TABLES = Object.values(LEGACY_TABLES).map((table) => table.prodName);
