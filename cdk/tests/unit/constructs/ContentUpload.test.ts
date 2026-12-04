import { Bucket } from "aws-cdk-lib/aws-s3";
import { describe, expect, it } from "vitest";
import { ContentUpload } from "../../../lib/constructs/ContentUpload";
import { findings } from "../../../lib/nag";
import { STATIONERY_FIXTURE, template, testStack } from "../../testApp";

describe("ContentUpload", () => {
  it("uploads to the prefix, never prunes, keeps objects on delete, caches a day", () => {
    const stack = testStack();
    const upload = new ContentUpload(stack, "Stationery", {
      bucket: Bucket.fromBucketName(stack, "Target", "write-now-stationery-test-1"),
      sourceDir: STATIONERY_FIXTURE,
      keyPrefix: "stationary/",
    });
    template(stack).hasResourceProperties("Custom::CDKBucketDeployment", {
      DestinationBucketName: "write-now-stationery-test-1",
      DestinationBucketKeyPrefix: "stationary/",
      Prune: false,
      RetainOnDelete: true,
      SystemMetadata: { "cache-control": "public, max-age=86400" },
    });
    expect(findings(upload)).toEqual([]);
  });
});
