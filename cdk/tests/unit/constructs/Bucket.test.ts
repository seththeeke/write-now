import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { Bucket } from "../../../lib/constructs/Bucket";
import { findings } from "../../../lib/nag";
import { template, testStack } from "../../testApp";

describe("Bucket", () => {
  it("is private, encrypted, SSL only, owner enforced, retained, with aborted uploads", () => {
    const stack = testStack();
    const bucket = new Bucket(stack, "Attachments", {
      stage: "Test",
      name: "attachments",
      abortIncompleteUploads: true,
    });
    expect(bucket.bucketName).toMatch(/^write-now-attachments-test-/);
    const t = template(stack);
    t.hasResource("AWS::S3::Bucket", {
      DeletionPolicy: "Retain",
      Properties: Match.objectLike({
        PublicAccessBlockConfiguration: {
          BlockPublicAcls: true,
          BlockPublicPolicy: true,
          IgnorePublicAcls: true,
          RestrictPublicBuckets: true,
        },
        BucketEncryption: {
          ServerSideEncryptionConfiguration: [
            { ServerSideEncryptionByDefault: { SSEAlgorithm: "AES256" } },
          ],
        },
        OwnershipControls: { Rules: [{ ObjectOwnership: "BucketOwnerEnforced" }] },
        LifecycleConfiguration: {
          Rules: [
            {
              Id: "AbortIncompleteUploads",
              Status: "Enabled",
              AbortIncompleteMultipartUpload: { DaysAfterInitiation: 1 },
            },
          ],
        },
      }),
    });
    t.hasResourceProperties("AWS::S3::BucketPolicy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Effect: "Deny",
            Condition: { Bool: { "aws:SecureTransport": "false" } },
          }),
        ]),
      },
    });
    expect(findings(stack)).toEqual([]);
  });

  it("keeps a legacy bucket's name and anonymous read when asked", () => {
    const stack = testStack();
    const bucket = new Bucket(stack, "Qr", {
      stage: "Prod",
      name: "qr",
      importedName: "write-now-qr-code-bucket",
      legacyPublicRead: true,
    });
    expect(bucket.bucketName).toBe("write-now-qr-code-bucket");
    const t = template(stack);
    t.hasResourceProperties("AWS::S3::Bucket", {
      BucketName: "write-now-qr-code-bucket",
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: false,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: false,
      },
      LifecycleConfiguration: Match.absent(),
    });
    t.hasResourceProperties("AWS::S3::BucketPolicy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Sid: "LegacyPublicRead",
            Principal: { AWS: "*" },
            Action: "s3:GetObject",
          }),
        ]),
      },
    });
    expect(findings(stack)).toEqual([]);
  });

  it("lets this account's CloudFront distributions read the named prefixes", () => {
    const stack = testStack();
    new Bucket(stack, "Stationery", {
      stage: "Test",
      name: "stationery",
      cloudFrontReadPrefixes: ["stationary/"],
    });
    template(stack).hasResourceProperties("AWS::S3::BucketPolicy", {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Sid: "CloudFrontRead",
            Principal: { Service: "cloudfront.amazonaws.com" },
            Action: "s3:GetObject",
            Condition: {
              StringEquals: { "AWS:SourceAccount": Match.anyValue() },
              ArnLike: { "AWS:SourceArn": Match.anyValue() },
            },
          }),
        ]),
      },
    });
    expect(findings(stack)).toEqual([]);
  });
});
