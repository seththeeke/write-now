import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface PostConfirmationLambdaProps {
    accountTable: ddb.Table;
    documentTable: ddb.Table;
}
export class PostConfirmationLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: PostConfirmationLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../backend-service')),
      handler: "controller/authentication-controller.postConfirmationHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "ACCOUNT_TABLE_NAME": props.accountTable.tableName,
        "DOCUMENT_TABLE_NAME": props.documentTable.tableName,
        "USERNAME_INDEX_NAME": "UsernameIndex"
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "PostConfirmationLambda",
      description: "Handles when a user confirms their login or confirms forgotten password with verification code"
    });

    props.accountTable.grantReadWriteData(this);
    props.documentTable.grantReadWriteData(this);
  }
}