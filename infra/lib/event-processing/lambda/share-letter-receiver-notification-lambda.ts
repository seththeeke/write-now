import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import * as sqs from '@aws-cdk/aws-sqs';
import * as lambdaEventSource from '@aws-cdk/aws-lambda-event-sources';
import path = require('path');
import * as iam from '@aws-cdk/aws-iam';

export interface ShareLetterReceiverNotificationLambdaProps {
  receiverNotificationQueue: sqs.Queue;
  receiverNotificationDlq: sqs.Queue;
  accountsTable: ddb.Table;
}
export class ShareLetterReceiverNotificationLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: ShareLetterReceiverNotificationLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/document-processing-controller.handleNotifyReceiver",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "ACCOUNT_TABLE_NAME": props.accountsTable.tableName
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "ShareLetterReceiverNotificationLambda",
      description: "Sends the receiver a notification when letters are shared",
      deadLetterQueue: props.receiverNotificationDlq
    });

    const receiverNotificationQueueSource = new lambdaEventSource.SqsEventSource(props.receiverNotificationQueue, {
        enabled: true
    });
    this.addEventSource(receiverNotificationQueueSource);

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

    props.accountsTable.grantReadData(this);
  }
}