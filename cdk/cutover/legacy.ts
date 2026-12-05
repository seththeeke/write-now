import { LEGACY_BUCKETS } from "../lib/legacyBuckets";
import type { TableIndex } from "../lib/constructs/Table";
import { LEGACY_TABLES } from "../lib/legacyTables";

/** The live Prod names the cutover touches (docs/specs/02-infrastructure.md sections 2.1 and 7.1). */
export const LEGACY_TABLE_NAMES = Object.values(LEGACY_TABLES).map((table) => table.prodName);
export const LEGACY_BUCKET_NAMES = Object.values(LEGACY_BUCKETS).map((bucket) => bucket.name);

export const LEGACY_API_STACK = "WriteNowInfraStack";
export const LEGACY_WEB_STACK = "WriteNowWebInfra";
export const LEGACY_WEB_BUCKET = "writenow.social";
export const LEGACY_USER_POOL = "WriteNowPrototypeUserPool";
export const STATEFUL_STACK = "WriteNowStateful-Prod";
export const APP_STACK = "WriteNowApp-Prod";
export const PIPELINE = "WriteNow";
export const MIGRATE_USERS_FUNCTION = "WriteNow-MigrateUsers-Prod";
export const SITE = "https://writenow.social";
export const API = "https://api.writenow.social";

/** The indexes step 3 adds, one at a time, in order (section 7.1 step 3). */
export const NEW_INDEXES: readonly { table: string; index: string }[] = [
  { table: "AccountTable", index: "EmailIndex" },
  { table: "AccountTable", index: "AuthReferenceIndex" },
  { table: "DocumentTable", index: "AccountLettersIndex" },
  { table: "DocumentTable", index: "ReceiverEmailIndex" },
];

/** The index definition from the one legacy table definition the stacks use. */
export function indexDefinition(tableName: string, indexName: string): TableIndex {
  const table = Object.values(LEGACY_TABLES).find((candidate) => candidate.prodName === tableName);
  const index = table?.indexes.find((candidate) => candidate.name === indexName);
  if (index === undefined) throw new Error(`No index ${indexName} on ${tableName}.`);
  return index;
}
