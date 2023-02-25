import * as cdk from '@aws-cdk/core';
import * as ddb from '@aws-cdk/aws-dynamodb';
import * as sns from '@aws-cdk/aws-sns';
import * as sqs from '@aws-cdk/aws-sqs';
import * as snsSubs from '@aws-cdk/aws-sns-subscriptions';
import * as s3 from '@aws-cdk/aws-s3';
import * as events from '@aws-cdk/aws-events';
import { DocumentEventDistributorLambda } from './lambda/document-event-distributor-lambda';
import { ShareLetterConfirmationLambda } from './lambda/share-letter-confirmation-lambda';
import { ScheduledUpdatePollerLambda } from './lambda/scheduled-update-poller-lambda';
import { ScheduledUpdateQueueProcessingLambda } from './lambda/scheduled-updates-queue-processing-lambda';
import { ShareLetterReceiverNotificationLambda } from './lambda/share-letter-receiver-notification-lambda';

export interface EventProcessingProps {
    documentTable: ddb.Table;
    accountsTable: ddb.Table;
    scheduledUpdatesTable: ddb.Table;
    qrCodeBucket: s3.Bucket;
}
export class EventProcessing extends cdk.Construct {
    documentTopic: sns.Topic;
    shareLetterQueue: sqs.Queue;
    shareLetterDlq: sqs.Queue;
    scheduledUpdatesQueue: sqs.Queue;
    scheduledUpdatesDlq: sqs.Queue;
    receiverNotificationQueue: sqs.Queue;
    receiverNotificationDlq: sqs.Queue;

    constructor(scope: cdk.Construct, id: string, props: EventProcessingProps) {
        super(scope, "EventProcessing");

        this.documentTopic = new sns.Topic(this, "DocumentTopic");

        const documentDistributorLambda = new DocumentEventDistributorLambda(this, "DocumentEventDistributorLambda", {
            documentTable: props.documentTable,
            documentTopic: this.documentTopic
        });

        this.shareLetterQueue = new sqs.Queue(this, "ShareLetterQueue", {
            visibilityTimeout: cdk.Duration.seconds(310)
        });
        this.shareLetterDlq = new sqs.Queue(this, "ShareLetterConfirmationDLQ", {
            visibilityTimeout: cdk.Duration.seconds(310)
        });

        this.receiverNotificationQueue = new sqs.Queue(this, "ReceiverNotificationQueue", {
            visibilityTimeout: cdk.Duration.seconds(310)
        });
        this.receiverNotificationDlq = new sqs.Queue(this, "ReceiverNotificationDLQ", {
            visibilityTimeout: cdk.Duration.seconds(310)
        });

        this.scheduledUpdatesQueue = new sqs.Queue(this, "ScheduledUpdatesQueue", {
            visibilityTimeout: cdk.Duration.seconds(310)
        });
        this.scheduledUpdatesDlq = new sqs.Queue(this, "ScheduledUpdatesDLQ", {
            visibilityTimeout: cdk.Duration.seconds(310)
        });

        this.documentTopic.addSubscription(new snsSubs.SqsSubscription(this.shareLetterQueue));
        this.documentTopic.addSubscription(new snsSubs.SqsSubscription(this.receiverNotificationQueue));

        const shareLetterConfirmationLambda = new ShareLetterConfirmationLambda(this, "ShareLetterConfirmationLambda", {
            shareLetterDlq: this.shareLetterDlq,
            shareLetterQueue: this.shareLetterQueue,
            qrCodeBucket: props.qrCodeBucket,
            accountsTable: props.accountsTable
        });

        const shareLetterReceiverNotificationLambda = new ShareLetterReceiverNotificationLambda(this, "ShareLetterReceiverNotificationLambda", {
            receiverNotificationDlq: this.receiverNotificationDlq,
            receiverNotificationQueue: this.receiverNotificationQueue,
            accountsTable: props.accountsTable
        });

        const scheduleUpdatePollerLambda = new ScheduledUpdatePollerLambda(this, "ScheduledUpdatePollerLambda", {
            scheduledUpdateTable: props.scheduledUpdatesTable,
            scheduledUpdatesQueue: this.scheduledUpdatesQueue
        });

        const scheduledUpdatesQueueProcessorLambda = new ScheduledUpdateQueueProcessingLambda(this, "ScheduledUpdateQueueProcessingLambda", {
            scheduledUpdateTable: props.scheduledUpdatesTable,
            scheduledUpdatesQueue: this.scheduledUpdatesQueue,
            documentTable: props.documentTable,
            scheduledUpdatesDlq: this.scheduledUpdatesDlq
        });
    }
}