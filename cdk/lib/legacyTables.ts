import type { TableIndex, TableProps } from "./constructs/Table";

/**
 * The four legacy-shaped tables (docs/specs/02-infrastructure.md section 3.1):
 * the legacy key `id`, streams with new and old images as in Prod, and the full
 * index set after the spec. Test creates them under new names (leg INF-2); Prod
 * imports the live tables under their legacy names (leg INF-5). Both read this
 * one definition, so code is identical across stages.
 */
export type LegacyTableId = "Account" | "Document" | "Stationery" | "ScheduledShare";

export interface LegacyTable {
  /** Base name of the Test table, `WriteNow-<base>-Test`. */
  base: string;
  /** The live Prod table's name. */
  prodName: string;
  indexes: TableIndex[];
}

/** Fields `GET /v1/letters` returns without reading a letter's content (docs/specs/03-backend.md section 2.2). */
export const LETTER_LIST_FIELDS = [
  "title",
  "preview",
  "body",
  "type",
  "fontFamily",
  "stationaryId",
  "stationeryKey",
  "shareType",
  "receiverEmail",
  "sentTimestamp",
  "lockStatus",
  "folderId",
  "createdTimestamp",
  "contentVersion",
  "moderationStatus",
  "authorization",
  "letterCode",
  "openCount",
  "qrPath",
];

/** Fields `GET /v1/inbox` returns; `body` serves the preview of legacy letters without one. */
export const LETTER_INBOX_FIELDS = [
  "accountId",
  "title",
  "preview",
  "body",
  "type",
  "fontFamily",
  "stationaryId",
  "stationeryKey",
  "shareType",
  "letterCode",
  "lockStatus",
  "openCount",
  "moderationStatus",
];

const hash = (name: string): TableIndex["partitionKey"] => ({ name, type: "S" });

export const LEGACY_TABLES: Record<LegacyTableId, LegacyTable> = {
  Account: {
    base: "Account",
    prodName: "AccountTable",
    indexes: [
      { name: "UsernameIndex", partitionKey: hash("username") },
      { name: "EmailIndex", partitionKey: hash("email") },
      { name: "AuthReferenceIndex", partitionKey: hash("authenticationReferenceId") },
    ],
  },
  Document: {
    base: "Document",
    prodName: "DocumentTable",
    indexes: [
      { name: "AccountIdIndex", partitionKey: hash("accountId") },
      {
        name: "AccountLettersIndex",
        partitionKey: hash("accountId"),
        sortKey: { name: "lastModifiedTimestamp", type: "N" },
        include: LETTER_LIST_FIELDS,
      },
      {
        name: "ReceiverEmailIndex",
        partitionKey: hash("receiverEmail"),
        sortKey: { name: "sentTimestamp", type: "N" },
        include: LETTER_INBOX_FIELDS,
      },
    ],
  },
  Stationery: { base: "Stationery", prodName: "StationaryTable", indexes: [] },
  ScheduledShare: {
    base: "ScheduledShare",
    prodName: "ScheduledUpdateTableV2",
    indexes: [
      { name: "ScheduledDateIndex", partitionKey: hash("dateField") },
      { name: "AccountIdIndex", partitionKey: hash("accountId") },
    ],
  },
};

/** Table props for a legacy-shaped table; Prod keeps the legacy physical name. */
export function legacyTableProps(id: LegacyTableId, stage: TableProps["stage"]): TableProps {
  const table = LEGACY_TABLES[id];
  return {
    stage,
    name: table.base,
    partitionKey: { name: "id", type: "S" },
    stream: "NEW_AND_OLD_IMAGES",
    indexes: table.indexes,
    ...(stage === "Prod" ? { importedName: table.prodName } : {}),
  };
}
