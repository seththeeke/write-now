import { CfnOutput, Stack, type StackProps } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { domainNames, EMAIL_DOMAIN, isProd, type StageName } from "../config";
import { Bucket } from "../constructs/Bucket";
import { StageParameter } from "../constructs/StageParameter";
import { Table } from "../constructs/Table";
import { UserPool } from "../constructs/UserPool";
import { QR_PREFIX, STATIONERY_PREFIX } from "../content";
import type { LegacyBucketId } from "../legacyBuckets";
import { addLegacyResources, type LegacyMode, type LegacyResources } from "../legacyResources";
import type { LegacyTableId } from "../legacyTables";

/** Physical names the pipeline's verification step reads, read-only (docs/specs/02-infrastructure.md section 9). */
export interface VerificationTargets {
  stage: StageName;
  /** Whether integration tests create users in the stage pool (Test only). */
  createsUsers: boolean;
  stackName: string;
  tables: string[];
  buckets: string[];
}

export interface StatefulStackProps extends StackProps {
  stage: StageName;
  /** Overrides the stage's host names from the config, for tests. */
  domain?: ReturnType<typeof domainNames>;
  /** How Prod holds the legacy tables and buckets; Test always creates its tables. */
  prodLegacy?: LegacyMode;
}

/* The stage's site, whose browsers upload images; a stage without a domain has none yet. */
function uploadOrigins(props: StatefulStackProps): string[] {
  const names = props.domain === undefined ? domainNames(props.stage) : props.domain;
  return names === null ? [] : [`https://${names.site}`];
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
  /**
   * The legacy-shaped tables: created new in Test (leg INF-2); in Prod they are
   * the live legacy tables, present after their import at the cutover.
   */
  readonly legacy: Partial<Record<LegacyTableId, Table>>;
  /** Prod's legacy stationery, QR and import buckets, once the stack owns them. */
  readonly legacyBuckets: Partial<Record<LegacyBucketId, Bucket>>;
  /** The resource mapping of the import in `import` mode (docs/specs/02-infrastructure.md section 7.1 step 8). */
  readonly importMapping: LegacyResources["importMapping"];
  readonly attachments: Bucket;
  /** The stationery bucket; Prod's is the legacy `stationary-bucket`, present after the cutover. */
  readonly stationery: Bucket | undefined;
  readonly userPool: UserPool;
  /** Outputs the pipeline's verification step reads; the itest client exists in Test only. */
  readonly userPoolIdOutput: CfnOutput;
  readonly itestClientIdOutput: CfnOutput | undefined;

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
    const mode: LegacyMode = isProd(props.stage) ? (props.prodLegacy ?? "absent") : "owned";
    const legacy = addLegacyResources(this, props.stage, mode);
    /* Resources being imported stay out of the app stack, so the import changes nothing else. */
    this.legacy = mode === "import" ? {} : legacy.tables;
    this.legacyBuckets = legacy.buckets;
    this.importMapping = legacy.importMapping;
    this.attachments = new Bucket(this, "Attachments", {
      stage: props.stage,
      name: "attachments",
      abortIncompleteUploads: true,
      cloudFrontReadPrefixes: [QR_PREFIX],
      uploadOrigins: uploadOrigins(props),
    });
    this.stationery = isProd(props.stage)
      ? legacy.buckets.Stationery
      : new Bucket(this, "Stationery", {
          stage: props.stage,
          name: "stationery",
          cloudFrontReadPrefixes: [STATIONERY_PREFIX],
        });
    this.userPool = new UserPool(this, "UserPool", {
      stage: props.stage,
      emailDomain: EMAIL_DOMAIN,
      region: this.region,
      itestClient: !isProd(props.stage),
    });
    this.userPoolIdOutput = new CfnOutput(this, "UserPoolId", {
      value: this.userPool.pool.userPoolId,
      description: "The stage user pool id.",
    });
    const itest = this.userPool.itestClient;
    this.itestClientIdOutput =
      itest === undefined
        ? undefined
        : new CfnOutput(this, "ItestClientId", {
            value: itest.userPoolClientId,
            description: "The client integration tests sign in through.",
          });
  }

  /** Physical names only, because the pipeline stack cannot reference this stack's attributes. */
  verificationTargets(): VerificationTargets {
    return {
      stage: this.stage,
      createsUsers: this.itestClientIdOutput !== undefined,
      stackName: this.stackName,
      tables: [this.library, ...Object.values(this.legacy)].map((table) => table.tableName),
      /* Every bucket the stack holds, the imported legacy ones included, once each. */
      buckets: [
        ...new Set(
          [this.attachments, this.stationery, ...Object.values(this.legacyBuckets)].flatMap(
            (bucket) => (bucket === undefined ? [] : [bucket.bucketName]),
          ),
        ),
      ],
    };
  }
}
