import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import * as sqs from '@aws-cdk/aws-sqs';
import * as lambdaEventSource from '@aws-cdk/aws-lambda-event-sources';
import * as s3 from '@aws-cdk/aws-s3';
import path = require('path');
import * as iam from '@aws-cdk/aws-iam';

export interface ShareLetterConfirmationLambdaProps {
  shareLetterQueue: sqs.Queue;
  shareLetterDlq: sqs.Queue;
  qrCodeBucket: s3.Bucket;
  accountsTable: ddb.Table;
}
export class ShareLetterConfirmationLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: ShareLetterConfirmationLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/document-processing-controller.handleShareLetterConfirmation",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "QR_CODE_BUCKET_NAME": props.qrCodeBucket.bucketName,
        "ACCOUNT_TABLE_NAME": props.accountsTable.tableName
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "ShareLetterConfirmationLambda",
      description: "Sends a letter confirmation email when you share a letter",
      deadLetterQueue: props.shareLetterDlq
    });

    const shareLetterQueueSource = new lambdaEventSource.SqsEventSource(props.shareLetterQueue, {
        enabled: true
    });
    this.addEventSource(shareLetterQueueSource);

    const emailPolicyStatement = new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
          "ses:SendEmail",
          "ses:SendRawEmail",
          "ses:SendTemplatedEmail",
          "ses:GetTemplate",
          "ses:ListTemplates"
      ],
      resources: [
          "*"
        ]
    });
    this.addToRolePolicy(emailPolicyStatement);

    props.qrCodeBucket.grantReadWrite(this);
    props.accountsTable.grantReadData(this);
  }
}