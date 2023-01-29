import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface AddScheduledUpdateLambdaProps {
    scheduledUpdateTable: ddb.Table;
    documentTable: ddb.Table;
}
export class AddScheduledUpdateLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: AddScheduledUpdateLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/scheduled-update-controller.addScheduledUpdateHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "DOCUMENT_TABLE_NAME": props.documentTable.tableName,
        "ACCOUNT_ID_INDEX_NAME": "AccountIdIndex",
        "SCHEDULED_UPDATE_TABLE_NAME": props.scheduledUpdateTable.tableName,
        "SCHEDULED_UPDATE_DATE_INDEX_NAME": "ScheduledDateIndex"
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "AddScheduledUpdateLambda",
      description: "Adds a scheduled update for a document"
    });

    props.scheduledUpdateTable.grantReadWriteData(this);
    props.documentTable.grantReadData(this);
  }
}