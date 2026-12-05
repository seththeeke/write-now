import { Match } from "aws-cdk-lib/assertions";
import { Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { describe, expect, it } from "vitest";
import { Table } from "../../../lib/constructs/Table";
import { findings } from "../../../lib/nag";
import { template, testStack } from "../../testApp";

describe("Table", () => {
  it("in Test is on demand, retained, stage-named, without PITR or deletion protection", () => {
    const stack = testStack();
    const table = new Table(stack, "Library", {
      stage: "Test",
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
    expect(table.tableName).toBe("WriteNow-Library-Test");
    const t = template(stack);
    t.hasResource("AWS::DynamoDB::Table", {
      DeletionPolicy: "Retain",
      UpdateReplacePolicy: "Retain",
      Properties: Match.objectLike({
        TableName: "WriteNow-Library-Test",
        BillingMode: "PAY_PER_REQUEST",
        DeletionProtectionEnabled: false,
        PointInTimeRecoverySpecification: { PointInTimeRecoveryEnabled: false },
        KeySchema: [
          { AttributeName: "PK", KeyType: "HASH" },
          { AttributeName: "SK", KeyType: "RANGE" },
        ],
        TimeToLiveSpecification: { AttributeName: "ttl", Enabled: true },
        GlobalSecondaryIndexes: [
          Match.objectLike({ IndexName: "GSI1", Projection: { ProjectionType: "ALL" } }),
        ],
      }),
    });
    expect(findings(stack)).toEqual([]);
  });

  it("in Prod has PITR and deletion protection, an imported name, numeric keys, streams and INCLUDE projections", () => {
    const stack = testStack();
    const table = new Table(stack, "Letters", {
      stage: "Prod",
      name: "Document",
      importedName: "DocumentTable",
      partitionKey: { name: "id", type: "S" },
      stream: "NEW_AND_OLD_IMAGES",
      indexes: [
        {
          name: "AccountLettersIndex",
          partitionKey: { name: "accountId", type: "S" },
          sortKey: { name: "lastModifiedTimestamp", type: "N" },
          include: ["title"],
        },
        { name: "AccountIdIndex", partitionKey: { name: "accountId", type: "S" } },
      ],
    });
    expect(table.tableName).toBe("DocumentTable");
    template(stack).hasResourceProperties("AWS::DynamoDB::Table", {
      TableName: "DocumentTable",
      DeletionProtectionEnabled: true,
      PointInTimeRecoverySpecification: { PointInTimeRecoveryEnabled: true },
      StreamSpecification: { StreamViewType: "NEW_AND_OLD_IMAGES" },
      AttributeDefinitions: Match.arrayWith([
        { AttributeName: "lastModifiedTimestamp", AttributeType: "N" },
      ]),
      GlobalSecondaryIndexes: [
        Match.objectLike({
          IndexName: "AccountLettersIndex",
          Projection: { ProjectionType: "INCLUDE", NonKeyAttributes: ["title"] },
        }),
        Match.objectLike({ IndexName: "AccountIdIndex", Projection: { ProjectionType: "ALL" } }),
      ],
    });
    expect(findings(stack)).toEqual([]);
  });

  it("grants item access on the table and each named index, with no wildcard", () => {
    const stack = testStack();
    const table = new Table(stack, "Letters", {
      stage: "Test",
      name: "Document",
      partitionKey: { name: "id", type: "S" },
      indexes: [{ name: "AccountLettersIndex", partitionKey: { name: "accountId", type: "S" } }],
    });
    const role = new Role(stack, "Reader", {
      assumedBy: new ServicePrincipal("lambda.amazonaws.com"),
    });
    table.grantData(role);
    const policy = JSON.stringify(template(stack).findResources("AWS::IAM::Policy"));
    expect(policy).toContain("/index/AccountLettersIndex");
    expect(policy).toContain("dynamodb:UpdateItem");
    expect(policy).not.toContain("/index/*");
  });
});
