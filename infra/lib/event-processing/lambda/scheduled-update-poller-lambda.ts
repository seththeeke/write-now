import * as cdk from '@aws-cdk/core';
import * as lambda from '@aws-cdk/aws-lambda';
import * as ddb from '@aws-cdk/aws-dynamodb';
import * as sqs from '@aws-cdk/aws-sqs';
import * as events from '@aws-cdk/aws-events';
import * as targets from '@aws-cdk/aws-events-targets'
import * as lambdaEventSource from '@aws-cdk/aws-lambda-event-sources';
import path = require('path');

export interface ScheduledUpdatePollerLambdaProps {
    scheduledUpdateTable: ddb.Table;
    scheduledUpdatesQueue: sqs.Queue;
}
export class ScheduledUpdatePollerLambda extends lambda.Function {
  constructor(scope: cdk.Construct, id: string, props: ScheduledUpdatePollerLambdaProps) {
    super(scope, id, {
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../../backend-service')),
      handler: "controller/scheduled-update-controller.pollScheduledUpdatesHandler",
      runtime: lambda.Runtime.NODEJS_12_X,
      tracing: lambda.Tracing.ACTIVE,
      environment: {
        "SCHEDULED_UPDATE_TABLE_NAME": props.scheduledUpdateTable.tableName,
        "SCHEDULED_UPDATE_DATE_INDEX_NAME": "ScheduledDateIndex",
        "SCHEDULED_UPDATE_QUEUE_URL": props.scheduledUpdatesQueue.queueUrl
      },
      timeout: cdk.Duration.seconds(300),
      functionName: "ScheduledUpdatePollerLambda",
      description: "Polls any potential scheduled updates that need to be executed"
    });

    props.scheduledUpdateTable.grantReadData(this);
    props.scheduledUpdatesQueue.grantSendMessages(this);

    const dailyScheduledUpdateRule = new events.Rule(this, "DailyScheduledUpdateEventRule", {
      ruleName: "DailyScheduledUpdateEventRule",
      description: "Cloudwatch rule to kickoff the scheduled updates on a daily basis",
      enabled: true,
      schedule: events.Schedule.rate(cdk.Duration.days(1))
    });

    dailyScheduledUpdateRule.addTarget(new targets.LambdaFunction(this));
  }
}