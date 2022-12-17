import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface PostAuthenticationLambdaProps {
  accountTable: ddb.Table
}
export class PostAuthenticationLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: PostAuthenticationLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../backend-service')),
      handler: "controller/authentication-controller.postAuthenticationHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "ACCOUNT_TABLE_NAME": props.accountTable.tableName,
        "USERNAME_INDEX_NAME": "UsernameIndex"
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "PostAuthenticationLambda",
      description: "Handles when a user logs in"
    });

    props.accountTable.grantReadWriteData(this);
  }
}