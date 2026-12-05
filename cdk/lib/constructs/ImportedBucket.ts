import { RemovalPolicy } from "aws-cdk-lib";
import { CfnBucket } from "aws-cdk-lib/aws-s3";
import { Construct } from "constructs";
import { LIVE_LEGACY } from "../legacyBuckets";
import { acknowledge } from "../nag";

/**
 * A legacy bucket in the shape CloudFormation imports it: exactly its live
 * configuration (`LIVE_LEGACY.buckets`), retained, and nothing else. Its path
 * matches the `Bucket` construct's, so after the import the managed shape
 * updates the same logical id (docs/specs/02-infrastructure.md section 7.1 step 8).
 */
export class ImportedBucket extends Construct {
  readonly resource: CfnBucket;

  constructor(scope: Construct, id: string, props: { bucketName: string }) {
    super(scope, id);
    const holder = new Construct(this, "Bucket");
    this.resource = new CfnBucket(holder, "Resource", {
      bucketName: props.bucketName,
      bucketEncryption: {
        serverSideEncryptionConfiguration: [
          {
            serverSideEncryptionByDefault: { sseAlgorithm: LIVE_LEGACY.buckets.encryption },
            bucketKeyEnabled: LIVE_LEGACY.buckets.bucketKeyEnabled,
          },
        ],
      },
    });
    this.resource.applyRemovalPolicy(RemovalPolicy.RETAIN);
    acknowledge(this.resource, [
      {
        id: "AwsSolutions-S1",
        reason:
          "The import matches the live bucket, which keeps no access logs; CloudTrail covers access.",
      },
      {
        id: "AwsSolutions-S10",
        reason:
          "The import changes nothing on the live bucket; the deploy after the cutover flag adds the SSL-only policy.",
      },
    ]);
  }
}
