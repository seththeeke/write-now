import { Duration, RemovalPolicy, Stack } from "aws-cdk-lib";
import { AnyPrincipal, PolicyStatement, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import {
  BlockPublicAccess,
  Bucket as S3Bucket,
  BucketEncryption,
  ObjectOwnership,
  type IBucket,
} from "aws-cdk-lib/aws-s3";
import { Construct } from "constructs";
import { bucketName, type StageName } from "../config";
import { acknowledge } from "../nag";

export interface BucketProps {
  stage: StageName;
  /** Base name; the bucket is `<slug>-<base>-<stage>-<account>` unless `importedName` is set. */
  name: string;
  /** The physical name of a legacy bucket this resource matches, for import. */
  importedName?: string;
  /**
   * Keeps anonymous `s3:GetObject` on a legacy bucket whose objects are linked
   * directly from emails already sent (docs/specs/02-infrastructure.md section 2.3).
   */
  legacyPublicRead?: boolean;
  /**
   * Key prefixes CloudFront distributions of this account may read through
   * origin access control (docs/specs/02-infrastructure.md section 2.3). The
   * policy names the account rather than one distribution, because the
   * distribution lives in the app stack, which this stack never references.
   */
  cloudFrontReadPrefixes?: string[];
  /** Aborts incomplete multipart uploads after 1 day, for buckets clients upload to. */
  abortIncompleteUploads?: boolean;
}

/**
 * The project bucket for user data and content: private, SSL enforced, S3
 * managed encryption, bucket owner enforced, retained on deletion. A legacy
 * bucket with public read keeps it until leg INF-8.
 */
export class Bucket extends Construct {
  /* Typed as IBucket because Bucket's optional isWebsite does not satisfy IBucket under exactOptionalPropertyTypes. */
  readonly bucket: IBucket;
  readonly bucketName: string;

  constructor(scope: Construct, id: string, props: BucketProps) {
    super(scope, id);
    const publicRead = props.legacyPublicRead === true;
    this.bucketName =
      props.importedName ?? bucketName(props.name, props.stage, Stack.of(this).account);
    const bucket = new S3Bucket(this, "Bucket", {
      bucketName: this.bucketName,
      blockPublicAccess: publicRead
        ? new BlockPublicAccess({
            blockPublicAcls: true,
            ignorePublicAcls: true,
            blockPublicPolicy: false,
            restrictPublicBuckets: false,
          })
        : BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: RemovalPolicy.RETAIN,
      ...(props.abortIncompleteUploads === true
        ? {
            lifecycleRules: [
              {
                id: "AbortIncompleteUploads",
                abortIncompleteMultipartUploadAfter: Duration.days(1),
              },
            ],
          }
        : {}),
    });
    if (publicRead) {
      bucket.addToResourcePolicy(
        new PolicyStatement({
          sid: "LegacyPublicRead",
          principals: [new AnyPrincipal()],
          actions: ["s3:GetObject"],
          resources: [bucket.arnForObjects("*")],
        }),
      );
    }
    const prefixes = props.cloudFrontReadPrefixes ?? [];
    if (prefixes.length > 0) {
      const stack = Stack.of(this);
      bucket.addToResourcePolicy(
        new PolicyStatement({
          sid: "CloudFrontRead",
          principals: [new ServicePrincipal("cloudfront.amazonaws.com")],
          actions: ["s3:GetObject"],
          resources: prefixes.map((prefix) => bucket.arnForObjects(`${prefix}*`)),
          conditions: {
            StringEquals: { "AWS:SourceAccount": stack.account },
            ArnLike: {
              "AWS:SourceArn": stack.formatArn({
                service: "cloudfront",
                region: "",
                resource: "distribution",
                resourceName: "*",
              }),
            },
          },
        }),
      );
    }
    this.bucket = bucket as IBucket;
    acknowledge(bucket, [
      {
        id: "AwsSolutions-S1",
        reason:
          "Server access logs are not kept at current traffic; CloudTrail management events and CloudFront metrics cover access.",
      },
      ...(publicRead
        ? [
            {
              id: "AwsSolutions-S2",
              reason:
                "Legacy bucket whose images are linked directly from emails already sent; public read ends in leg INF-8 where it can.",
            },
            {
              id: "AwsSolutions-S5",
              reason:
                "Legacy bucket read anonymously by links already sent; origin access control applies to its CloudFront behavior.",
            },
          ]
        : []),
    ]);
  }
}
