import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface PreTokenGenerationLambdaProps {
  accountTable: ddb.Table
}
export class PreTokenGenerationLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: PreTokenGenerationLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../backend-service')),
      handler: "controller/authentication-controller.preTokenGenerationHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "ACCOUNT_TABLE_NAME": props.accountTable.tableName,
        "USERNAME_INDEX_NAME": "UsernameIndex"
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "PreTokenGenerationLambda",
      description: "Handles adding user attributes to token on authentication"
    });

    props.accountTable.grantReadWriteData(this);
  }
}