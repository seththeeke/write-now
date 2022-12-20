import * as cdk from '@aws-cdk/core';
import * as ddb from '@aws-cdk/aws-dynamodb';

export class Storage extends cdk.Construct {
    accountTable: ddb.Table;
    documentTable: ddb.Table;

    constructor(scope: cdk.Construct) {
        super(scope, "WriteNowStorage");

        this.accountTable = new ddb.Table(this, "AccountTable", {
            partitionKey: {
                name: "id",
                type: ddb.AttributeType.STRING
            },
            pointInTimeRecovery: true,
            billingMode: ddb.BillingMode.PAY_PER_REQUEST,
            tableName: "AccountTable",
            stream: ddb.StreamViewType.NEW_AND_OLD_IMAGES
        });
        this.accountTable.addGlobalSecondaryIndex({
            indexName: "UsernameIndex",
            partitionKey: {
                name: "username",
                type: ddb.AttributeType.STRING
            }
        });

        this.documentTable = new ddb.Table(this, "DocumentTable", {
            partitionKey: {
                name: "id",
                type: ddb.AttributeType.STRING
            },
            pointInTimeRecovery: true,
            billingMode: ddb.BillingMode.PAY_PER_REQUEST,
            tableName: "DocumentTable",
            stream: ddb.StreamViewType.NEW_AND_OLD_IMAGES
        });
        this.documentTable.addGlobalSecondaryIndex({
            indexName: "AccountIdIndex",
            partitionKey: {
                name: "accountId",
                type: ddb.AttributeType.STRING
            }
        });
    }
}