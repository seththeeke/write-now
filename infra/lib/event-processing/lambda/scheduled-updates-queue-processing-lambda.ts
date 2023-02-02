import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import * as sqs from '@aws-cdk/aws-sqs';
import * as lambdaEventSource from '@aws-cdk/aws-lambda-event-sources';
import path = require('path');

export interface ScheduledUpdateQueueProcessingLambdaProps {
    scheduledUpdateTable: ddb.Table;
    documentTable: ddb.Table;
    scheduledUpdatesDlq: sqs.Queue;
    scheduledUpdatesQueue: sqs.Queue;
}
export class ScheduledUpdateQueueProcessingLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: ScheduledUpdateQueueProcessingLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/scheduled-update-controller.scheduledUpdatesQueueProcessingHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "SCHEDULED_UPDATE_TABLE_NAME": props.scheduledUpdateTable.tableName,
        "DOCUMENT_TABLE_NAME": props.documentTable.tableName
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "ScheduledUpdateQueueProcessingLambda",
      description: "Processes the scheduled update events to perform the scheduled sharing",
      deadLetterQueue: props.scheduledUpdatesDlq
    });

    props.scheduledUpdateTable.grantReadWriteData(this);
    props.scheduledUpdatesDlq.grantSendMessages(this);
    props.documentTable.grantReadWriteData(this);

    const scheduledUpdateQueueSource = new lambdaEventSource.SqsEventSource(props.scheduledUpdatesQueue, {
        enabled: true
    });
    this.addEventSource(scheduledUpdateQueueSource);
  }
}