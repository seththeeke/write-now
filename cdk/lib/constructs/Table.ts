import { RemovalPolicy } from "aws-cdk-lib";
import {
  AttributeType,
  BillingMode,
  ProjectionType,
  StreamViewType,
  Table as DynamoTable,
} from "aws-cdk-lib/aws-dynamodb";
import { PolicyStatement, type IGrantable } from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";
import { isProd, resourceName, type StageName } from "../config";
import { acknowledge } from "../nag";

export interface TableKey {
  name: string;
  type: "S" | "N";
}

export interface TableIndex {
  name: string;
  partitionKey: TableKey;
  sortKey?: TableKey;
  /** `ALL` by default; a list projects only those attributes besides the keys. */
  include?: string[];
}

export interface TableProps {
  stage: StageName;
  /** Base name; the table is `<Project>-<base>-<Stage>` unless `importedName` is set. */
  name: string;
  partitionKey: TableKey;
  sortKey?: TableKey;
  indexes?: TableIndex[];
  timeToLiveAttribute?: string;
  stream?: "NEW_IMAGE" | "NEW_AND_OLD_IMAGES" | "KEYS_ONLY" | "OLD_IMAGE";
  /** The physical name of a legacy table this resource matches, for import (docs/specs/02-infrastructure.md section 3). */
  importedName?: string;
}

const attribute = (key: TableKey): { name: string; type: AttributeType } => ({
  name: key.name,
  type: key.type === "S" ? AttributeType.STRING : AttributeType.NUMBER,
});

/**
 * The project DynamoDB table (docs/standards/aws.md section 6): on-demand,
 * stage-suffixed name, retained on deletion, with point-in-time recovery and
 * deletion protection in Prod. Its physical name never changes once deployed
 * (tests/unit/stacks/statefulGuard.test.ts).
 */
export class Table extends Construct {
  readonly table: DynamoTable;
  readonly tableName: string;
  readonly indexNames: string[];

  constructor(scope: Construct, id: string, props: TableProps) {
    super(scope, id);
    const prod = isProd(props.stage);
    this.tableName = props.importedName ?? resourceName(props.name, props.stage);
    this.table = new DynamoTable(this, "Table", {
      tableName: this.tableName,
      partitionKey: attribute(props.partitionKey),
      ...(props.sortKey === undefined ? {} : { sortKey: attribute(props.sortKey) }),
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
      deletionProtection: prod,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: prod },
      ...(props.timeToLiveAttribute === undefined
        ? {}
        : { timeToLiveAttribute: props.timeToLiveAttribute }),
      ...(props.stream === undefined ? {} : { stream: StreamViewType[props.stream] }),
    });
    this.indexNames = (props.indexes ?? []).map((index) => index.name);
    for (const index of props.indexes ?? []) {
      this.table.addGlobalSecondaryIndex({
        indexName: index.name,
        partitionKey: attribute(index.partitionKey),
        ...(index.sortKey === undefined ? {} : { sortKey: attribute(index.sortKey) }),
        ...(index.include === undefined
          ? { projectionType: ProjectionType.ALL }
          : { projectionType: ProjectionType.INCLUDE, nonKeyAttributes: index.include }),
      });
    }
    if (!prod) {
      acknowledge(this.table, [
        {
          id: "AwsSolutions-DDB3",
          reason:
            "Test tables hold only test data that integration tests recreate; point-in-time recovery is on in Prod.",
        },
      ]);
    }
  }

  /**
   * Item reads and writes on the table and queries on each named index, with no
   * wildcard resource (docs/standards/aws.md section 14 rule 2).
   */
  grantData(grantee: IGrantable): void {
    const arn = this.table.tableArn;
    grantee.grantPrincipal.addToPrincipalPolicy(
      new PolicyStatement({
        actions: [
          "dynamodb:GetItem",
          "dynamodb:BatchGetItem",
          "dynamodb:Query",
          "dynamodb:PutItem",
          "dynamodb:UpdateItem",
          "dynamodb:DeleteItem",
          "dynamodb:BatchWriteItem",
          "dynamodb:ConditionCheckItem",
        ],
        resources: [arn, ...this.indexNames.map((name) => `${arn}/index/${name}`)],
      }),
    );
  }
}
