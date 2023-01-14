import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface UpdateEmailPreferenceLambdaProps {
  accountsTable: ddb.Table;
}
export class UpdateEmailPreferenceLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: UpdateEmailPreferenceLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/accounts-controller.updateEmailPreferencesHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "ACCOUNT_TABLE_NAME": props.accountsTable.tableName,
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "UpdateEmailPreferenceLambda",
      description: "Updates a user's email preference"
    });

    props.accountsTable.grantReadWriteData(this);
  }
}