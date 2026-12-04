import { Stack, type StackProps } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { EMAIL_DOMAIN, isProd, type StageName } from "../config";
import { Bucket } from "../constructs/Bucket";
import { StageParameter } from "../constructs/StageParameter";
import { Table } from "../constructs/Table";
import { UserPool } from "../constructs/UserPool";

/** Physical names the pipeline's verification step reads, read-only (docs/specs/02-infrastructure.md section 9). */
export interface VerificationTargets {
  stackName: string;
  tables: string[];
  buckets: string[];
}

export interface StatefulStackProps extends StackProps {
  stage: StageName;
}

/**
 * Tables, the user pool, buckets with user data and secrets for one stage
 * (docs/specs/02-infrastructure.md). Every resource is retained on deletion, and
 * termination protection is on in Prod. Prod's legacy tables and buckets join it
 * by resource import at the cutover (leg INF-7); until then it holds only new
 * resources. It never references the app stack.
 */
export class StatefulStack extends Stack {
  readonly stage: StageName;
  readonly library: Table;
  readonly attachments: Bucket;
  /** The stationery bucket; Prod's is the legacy `stationary-bucket`, present after the cutover. */
  readonly stationery: Bucket | undefined;
  readonly userPool: UserPool;

  constructor(scope: Construct, id: string, props: StatefulStackProps) {
    super(scope, id, { ...props, terminationProtection: isProd(props.stage) });
    this.stage = props.stage;
    new StageParameter(this, "StageMarker", {
      stage: props.stage,
      name: "stateful-stack",
      value: props.stage,
      description: "Marks the stage's stateful stack as deployed.",
    });
    this.library = new Table(this, "Library", {
      stage: props.stage,
      name: "Library",
      partitionKey: { name: "PK", type: "S" },
      sortKey: { name: "SK", type: "S" },
      indexes: [
        {
          name: "GSI1",
          partitionKey: { name: "GSI1PK", type: "S" },
          sortKey: { name: "GSI1SK", type: "S" },
        },
      ],
      timeToLiveAttribute: "ttl",
    });
    this.attachments = new Bucket(this, "Attachments", {
      stage: props.stage,
      name: "attachments",
      abortIncompleteUploads: true,
    });
    this.stationery = isProd(props.stage)
      ? undefined
      : new Bucket(this, "Stationery", { stage: props.stage, name: "stationery" });
    this.userPool = new UserPool(this, "UserPool", {
      stage: props.stage,
      emailDomain: EMAIL_DOMAIN,
      region: this.region,
    });
  }

  /** Physical names only, because the pipeline stack cannot reference this stack's attributes. */
  verificationTargets(): VerificationTargets {
    return {
      stackName: this.stackName,
      tables: [this.library.tableName],
      buckets: [this.attachments, this.stationery].flatMap((bucket) =>
        bucket === undefined ? [] : [bucket.bucketName],
      ),
    };
  }
}
