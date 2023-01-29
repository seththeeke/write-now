import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface GetScheduledUpdateLambdaProps {
    scheduledUpdateTable: ddb.Table;
}
export class GetScheduledUpdateLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: GetScheduledUpdateLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/scheduled-update-controller.getScheduledUpdateHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "SCHEDULED_UPDATE_TABLE_NAME": props.scheduledUpdateTable.tableName,
        "SCHEDULED_UPDATE_ACCOUNT_ID_INDEX": "AccountIdIndex"
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "GetScheduledUpdateLambda",
      description: "Fetches all scheduled updates for a user"
    });

    props.scheduledUpdateTable.grantReadWriteData(this);
  }
}