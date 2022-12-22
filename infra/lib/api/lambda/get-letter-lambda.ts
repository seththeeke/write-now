import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface GetLetterLambdaProps {
  documentTable: ddb.Table
}
export class GetLetterLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: GetLetterLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/letters-controller.getLetterHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "DOCUMENT_TABLE_NAME": props.documentTable.tableName
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "GetLetterLambda",
      description: "Retrieves a single letter from a public endpoint if the letter is marked public"
    });

    props.documentTable.grantReadWriteData(this);
  }
}