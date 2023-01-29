import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface DeleteScheduledUpdateLambdaProps {
    scheduledUpdateTable: ddb.Table;
}
export class DeleteScheduledUpdateLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: DeleteScheduledUpdateLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/scheduled-update-controller.deleteScheduledUpdateHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "SCHEDULED_UPDATE_TABLE_NAME": props.scheduledUpdateTable.tableName,
        "SCHEDULED_UPDATE_DATE_INDEX_NAME": "ScheduledDateIndex"
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "DeleteScheduledUpdateLambda",
      description: "Deletes a scheduled update for a document"
    });

    props.scheduledUpdateTable.grantReadWriteData(this);
  }
}