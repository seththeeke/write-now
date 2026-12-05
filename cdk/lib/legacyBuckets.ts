import { STATIONERY_PREFIX } from "./content";

/**
 * The three legacy Prod buckets that join `WriteNowStateful-Prod` by resource
 * import at the cutover (docs/specs/02-infrastructure.md sections 2.3 and 3.2).
 * `constructId` is fixed: the import mapping and every later deploy name the
 * bucket by the logical id it yields.
 */
export type LegacyBucketId = "Stationery" | "QrCodes" | "Imports";

export interface LegacyBucket {
  name: string;
  constructId: string;
  /** Key prefixes CloudFront reads through origin access control once the stack owns the bucket. */
  cloudFrontReadPrefixes: string[];
}

export const LEGACY_BUCKETS: Record<LegacyBucketId, LegacyBucket> = {
  Stationery: {
    name: "stationary-bucket",
    constructId: "Stationery",
    cloudFrontReadPrefixes: [STATIONERY_PREFIX],
  },
  QrCodes: {
    name: "write-now-qr-code-bucket",
    constructId: "LegacyQrCodes",
    cloudFrontReadPrefixes: [],
  },
  Imports: {
    name: "write-now-import-letter-bucket",
    constructId: "LegacyImports",
    cloudFrontReadPrefixes: [""],
  },
};

/**
 * The live configuration of the legacy resources, recorded 2026-12-05 by
 * read-only describe calls, which the `importLegacy=true` template matches
 * (leg INF-5). The tables gain their step 3 indexes and deletion protection
 * before the import (section 7.1).
 */
export const LIVE_LEGACY = {
  tables: {
    billingMode: "PAY_PER_REQUEST",
    streamViewType: "NEW_AND_OLD_IMAGES",
    pointInTimeRecovery: true,
    /** No SSE description: encrypted with an AWS owned key. */
    encryption: "AWS_OWNED",
    timeToLive: false,
    indexes: {
      AccountTable: ["UsernameIndex"],
      DocumentTable: ["AccountIdIndex"],
      StationaryTable: [],
      ScheduledUpdateTableV2: ["ScheduledDateIndex", "AccountIdIndex"],
    },
  },
  buckets: {
    encryption: "AES256",
    bucketKeyEnabled: false,
    versioning: false,
    publicAccessBlock: false,
    ownershipControls: false,
    cors: false,
    lifecycle: false,
    website: false,
    logging: false,
  },
} as const;
