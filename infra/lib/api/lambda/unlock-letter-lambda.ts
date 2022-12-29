import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface UnlockLetterLambdaProps {
  documentTable: ddb.Table;
}
export class UnlockLetterLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: UnlockLetterLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/documents-controller.unlockLetterHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "DOCUMENT_TABLE_NAME": props.documentTable.tableName
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "UnlockLetterLambda",
      description: "Unlocks a letter given a code"
    });

    props.documentTable.grantReadWriteData(this);
  }
}