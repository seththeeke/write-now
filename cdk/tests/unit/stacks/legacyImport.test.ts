import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LIVE_LEGACY } from "../../../lib/legacyBuckets";
import { LEGACY_PROD_TABLES, type LegacyMode } from "../../../lib/legacyResources";
import { findings } from "../../../lib/nag";
import { StatefulStack } from "../../../lib/stacks/StatefulStack";
import { prodLegacyMode } from "../../../lib/stage";
import { template, testApp, UNIT_CONTEXT } from "../../testApp";

interface Resource {
  Type: string;
  Properties?: Record<string, unknown>;
  DeletionPolicy?: string;
}

const prod = (mode: LegacyMode): StatefulStack =>
  new StatefulStack(testApp(), "Stateful", {
    stackName: "WriteNowStateful-Prod",
    stage: "Prod",
    prodLegacy: mode,
    env: { region: "us-east-1" },
  });

const resources = (stack: StatefulStack): Record<string, Resource> =>
  template(stack).toJSON()["Resources"] as Record<string, Resource>;

const MAPPING = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("../../../cutover/import-mapping.json", import.meta.url)),
    "utf8",
  ),
) as Record<string, unknown>;

describe("the importLegacy synthesis of WriteNowStateful-Prod (leg INF-5)", () => {
  it("holds only the existing resources plus the four tables and three buckets", () => {
    const before = resources(prod("absent"));
    const imported = resources(prod("import"));
    const added = Object.keys(imported).filter((id) => !(id in before));
    expect(added.sort()).toEqual(Object.keys(MAPPING).sort());
    for (const id of Object.keys(before)) expect(imported[id]).toEqual(before[id]);
    expect(prod("import").legacy).toEqual({});
    expect(prod("import").stationery).toBeUndefined();
  });

  it("matches each table's live configuration after the step 3 indexes", () => {
    const imported = resources(prod("import"));
    for (const [id, target] of Object.entries(MAPPING)) {
      const resource = imported[id];
      if (resource?.Type !== "AWS::DynamoDB::Table") continue;
      const name = (target as { TableName: string }).TableName;
      expect(LEGACY_PROD_TABLES).toContain(name);
      expect(resource.DeletionPolicy).toBe("Retain");
      expect(resource.Properties).toMatchObject({
        TableName: name,
        BillingMode: LIVE_LEGACY.tables.billingMode,
        StreamSpecification: { StreamViewType: LIVE_LEGACY.tables.streamViewType },
        PointInTimeRecoverySpecification: {
          PointInTimeRecoveryEnabled: LIVE_LEGACY.tables.pointInTimeRecovery,
        },
        DeletionProtectionEnabled: true,
        KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
      });
      expect(resource.Properties).not.toHaveProperty("SSESpecification");
      expect(resource.Properties).not.toHaveProperty("TimeToLiveSpecification");
      const indexes = (
        (resource.Properties?.["GlobalSecondaryIndexes"] ?? []) as { IndexName: string }[]
      ).map((index) => index.IndexName);
      const live: readonly string[] =
        LIVE_LEGACY.tables.indexes[name as keyof typeof LIVE_LEGACY.tables.indexes];
      expect(indexes).toEqual(expect.arrayContaining([...live]));
    }
  });

  it("matches each bucket's live configuration and nothing more", () => {
    const imported = resources(prod("import"));
    const buckets = Object.entries(MAPPING).filter(
      ([id]) => imported[id]?.Type === "AWS::S3::Bucket",
    );
    expect(buckets).toHaveLength(3);
    for (const [id, target] of buckets) {
      expect(imported[id]).toEqual({
        Type: "AWS::S3::Bucket",
        Properties: {
          BucketName: (target as { BucketName: string }).BucketName,
          BucketEncryption: {
            ServerSideEncryptionConfiguration: [
              {
                ServerSideEncryptionByDefault: { SSEAlgorithm: LIVE_LEGACY.buckets.encryption },
                BucketKeyEnabled: LIVE_LEGACY.buckets.bucketKeyEnabled,
              },
            ],
          },
        },
        UpdateReplacePolicy: "Retain",
        DeletionPolicy: "Retain",
      });
    }
    expect(
      Object.values(imported).some(
        (resource) =>
          resource.Type === "AWS::S3::BucketPolicy" &&
          JSON.stringify(resource).includes("stationary-bucket"),
      ),
    ).toBe(false);
    expect(findings(prod("import"))).toEqual([]);
  });

  it("keeps the logical ids once the stack owns the resources, and the committed mapping is current", () => {
    expect(prod("import").importMapping).toEqual(MAPPING);
    const owned = prod("owned");
    expect(owned.importMapping).toEqual(MAPPING);
    expect(Object.keys(owned.legacy)).toHaveLength(4);
    expect(owned.stationery?.bucketName).toBe("stationary-bucket");
    expect(Object.keys(owned.legacyBuckets).sort()).toEqual(["Imports", "QrCodes", "Stationery"]);
    expect(findings(owned)).toEqual([]);
  });

  it("chooses the mode from the importLegacy context and the cutover flag", () => {
    expect(prodLegacyMode(testApp({ ...UNIT_CONTEXT, importLegacy: "true" }))).toBe("import");
    expect(prodLegacyMode(testApp(), true)).toBe("owned");
    expect(prodLegacyMode(testApp(), false)).toBe("absent");
    expect(prodLegacyMode(testApp())).toBe("absent");
  });
});
