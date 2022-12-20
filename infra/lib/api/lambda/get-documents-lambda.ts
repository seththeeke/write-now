import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import path = require('path');

export interface GetDocumentsLambdaProps {
  documentTable: ddb.Table
}
export class GetDocumentsLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: GetDocumentsLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/documents-controller.getDocumentsHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "DOCUMENT_TABLE_NAME": props.documentTable.tableName,
        "ACCOUNT_ID_INDEX_NAME": "AccountIdIndex"
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "GetDocumentsLambda",
      description: "Retrieves all documents for a user"
    });

    props.documentTable.grantReadWriteData(this);
  }
}