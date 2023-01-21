import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import * as s3 from '@aws-cdk/aws-s3';
import path = require('path');
import * as iam from '@aws-cdk/aws-iam';

export interface ImportLetterLambdaProps {
  documentTable: ddb.Table;
  importLetterBucket: s3.Bucket;
}
export class ImportLetterLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: ImportLetterLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/documents-controller.importLetterHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "DOCUMENT_TABLE_NAME": props.documentTable.tableName,
        "IMPORT_LETTER_BUCKET_NAME": props.importLetterBucket.bucketName
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "ImportLetterLambda",
      description: "Imports a single letter"
    });

    const textDetectPolicy = new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        "rekognition:DetectText"
      ],
      resources: [
        "*"
      ]
    });
    this.addToRolePolicy(textDetectPolicy);

    props.documentTable.grantReadWriteData(this);
    props.importLetterBucket.grantReadWrite(this);
  }
}