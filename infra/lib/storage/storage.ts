import * as cdk from '@aws-cdk/core';
import * as ddb from '@aws-cdk/aws-dynamodb';
import * as s3 from '@aws-cdk/aws-s3';

export class Storage extends cdk.Construct {
    accountTable: ddb.Table;
    documentTable: ddb.Table;
    stationaryTable: ddb.Table;
    stationaryBucket: s3.Bucket;
    qrCodeBucket: s3.Bucket;
    importLetterBucket: s3.Bucket;
    scheduledUpdateTable: ddb.Table;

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

        this.stationaryTable = new ddb.Table(this, "StationaryTable", {
            partitionKey: {
                name: "id",
                type: ddb.AttributeType.STRING
            },
            pointInTimeRecovery: true,
            billingMode: ddb.BillingMode.PAY_PER_REQUEST,
            tableName: "StationaryTable",
            stream: ddb.StreamViewType.NEW_AND_OLD_IMAGES
        });

        this.scheduledUpdateTable = new ddb.Table(this, "ScheduledUpdateTableV2", {
            partitionKey: {
                name: "id",
                type: ddb.AttributeType.STRING
            },
            pointInTimeRecovery: true,
            billingMode: ddb.BillingMode.PAY_PER_REQUEST,
            tableName: "ScheduledUpdateTableV2",
            stream: ddb.StreamViewType.NEW_AND_OLD_IMAGES
        });
        this.scheduledUpdateTable.addGlobalSecondaryIndex({
            indexName: "ScheduledDateIndex",
            partitionKey: {
                name: "dateField",
                type: ddb.AttributeType.STRING
            }
        });
        this.scheduledUpdateTable.addGlobalSecondaryIndex({
            indexName: "AccountIdIndex",
            partitionKey: {
                name: "accountId",
                type: ddb.AttributeType.STRING
            }
        });

        this.stationaryBucket = new s3.Bucket(this, "StationaryBucket", {
            bucketName: "stationary-bucket",
            publicReadAccess: true
        });

        this.qrCodeBucket = new s3.Bucket(this, "QRCodeBucket", {
            bucketName: "write-now-qr-code-bucket",
            publicReadAccess: true
        });

        this.importLetterBucket = new s3.Bucket(this, "ImportLetterBucket", {
            bucketName: "write-now-import-letter-bucket",
            publicReadAccess: true
        });
    }
}