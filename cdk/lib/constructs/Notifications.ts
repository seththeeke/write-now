import { Duration, Stack } from "aws-cdk-lib";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { SqsEventSource } from "aws-cdk-lib/aws-lambda-event-sources";
import { SqsSubscription } from "aws-cdk-lib/aws-sns-subscriptions";
import { Construct } from "constructs";
import type { StageName } from "../config";
import { acknowledge } from "../nag";
import { Function } from "./Function";
import { Queue } from "./Queue";
import type { Table } from "./Table";
import { Topic } from "./Topic";

export interface NotificationsProps {
  stage: StageName;
  /** Tables the consumer reads (accounts) and writes (sent markers in the Library). */
  tables: { account: Table; letter: Table; library: Table };
  /** The SES identity every email is sent from. */
  emailDomain: string;
}

/**
 * Domain events and the emails they send (docs/specs/03-backend.md sections 2.6
 * and 5): topic `<Project>-Events-<Stage>` feeding queue
 * `<Project>-Notifications-<Stage>` (raw messages, a dead-letter queue after three
 * receives) and the `notifications` controller reading it ten at a time with
 * partial batch failures.
 */
export class Notifications extends Construct {
  readonly topic: Topic;
  readonly queue: Queue;
  readonly consumer: Function;

  constructor(scope: Construct, id: string, props: NotificationsProps) {
    super(scope, id);
    const timeout = Duration.seconds(30);
    this.topic = new Topic(this, "Events", { stage: props.stage, name: "Events" });
    this.queue = new Queue(this, "Queue", {
      stage: props.stage,
      name: "Notifications",
      visibilityTimeout: Duration.seconds(timeout.toSeconds() * 6),
    });
    this.topic.topic.addSubscription(
      new SqsSubscription(this.queue.queue, { rawMessageDelivery: true }),
    );
    this.consumer = new Function(this, "Consumer", {
      stage: props.stage,
      name: "Notifications",
      entry: "controller/queue/notifications/handler.ts",
      description: "Sends the emails each domain event asks for",
      timeout,
      environment: {
        ACCOUNT_TABLE: props.tables.account.tableName,
        LETTER_TABLE: props.tables.letter.tableName,
        LIBRARY_TABLE: props.tables.library.tableName,
      },
    });
    this.consumer.function.addEventSource(
      new SqsEventSource(this.queue.queue, { batchSize: 10, reportBatchItemFailures: true }),
    );
    for (const table of Object.values(props.tables)) table.grantData(this.consumer.function);
    this.consumer.role.addToPrincipalPolicy(
      new PolicyStatement({
        actions: ["ses:SendEmail"],
        resources: [
          Stack.of(this).formatArn({
            service: "ses",
            resource: "identity",
            resourceName: props.emailDomain,
          }),
        ],
      }),
    );
  }

  /** Lets a function publish events to the topic, which it finds through `EVENTS_TOPIC_ARN`. */
  connectPublisher(publisher: Function): void {
    publisher.function.addEnvironment("EVENTS_TOPIC_ARN", this.topic.topic.topicArn);
    this.topic.topic.grantPublish(publisher.function);
    acknowledge(publisher.role, [
      {
        id: "AwsSolutions-IAM5",
        reason:
          "Publishing to a topic encrypted with the AWS managed SNS key needs kms:GenerateDataKey* on that key, whose id the alias hides.",
      },
    ]);
  }
}
