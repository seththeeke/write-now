import { Duration } from "aws-cdk-lib";
import type { IBucket } from "aws-cdk-lib/aws-s3";
import { BucketDeployment, CacheControl, Source } from "aws-cdk-lib/aws-s3-deployment";
import { Construct } from "constructs";
import { acknowledgeDeploymentHandler } from "./WebHosting";

export interface ContentUploadProps {
  /** The destination bucket, in the stateful stack. */
  bucket: IBucket;
  /** Local directory whose files are uploaded. */
  sourceDir: string;
  /** Key prefix in the bucket, ending in `/`. */
  keyPrefix: string;
}

/**
 * Uploads a directory of content to a bucket prefix with `prune: false`, so it
 * adds and replaces objects and never deletes one (docs/specs/02-infrastructure.md
 * section 2.3 rule 3). Objects cache for one day.
 */
export class ContentUpload extends Construct {
  readonly deployment: BucketDeployment;

  constructor(scope: Construct, id: string, props: ContentUploadProps) {
    super(scope, id);
    this.deployment = new BucketDeployment(this, "Upload", {
      destinationBucket: props.bucket,
      destinationKeyPrefix: props.keyPrefix,
      sources: [Source.asset(props.sourceDir)],
      cacheControl: [CacheControl.setPublic(), CacheControl.maxAge(Duration.days(1))],
      prune: false,
      retainOnDelete: true,
    });
    acknowledgeDeploymentHandler(this.deployment);
  }
}
