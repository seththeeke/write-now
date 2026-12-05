import { Duration } from "aws-cdk-lib";
import { Stats } from "aws-cdk-lib/aws-cloudwatch";
import { Queue as SqsQueue, QueueEncryption } from "aws-cdk-lib/aws-sqs";
import { Construct } from "constructs";
import { resourceName, type StageName } from "../config";
import { Alarm, ALARM_PERIOD } from "./Alarm";

export interface QueueProps {
  stage: StageName;
  /** Base name; the queue is `<Project>-<base>-<Stage>` and its dead letters `<Project>-<base>DLQ-<Stage>`. */
  name: string;
  /** At least the consumer's timeout, so a message is not received twice while it runs. */
  visibilityTimeout: Duration;
}

/**
 * The project queue (docs/standards/aws.md section 6): SQS with a dead-letter
 * queue after three receives, both encrypted and reachable only over TLS, and an
 * alarm on any message in the dead-letter queue (docs/specs/02-infrastructure.md
 * section 6).
 */
export class Queue extends Construct {
  readonly queue: SqsQueue;
  readonly deadLetters: SqsQueue;

  constructor(scope: Construct, id: string, props: QueueProps) {
    super(scope, id);
    this.deadLetters = new SqsQueue(this, "DeadLetters", {
      queueName: resourceName(`${props.name}DLQ`, props.stage),
      encryption: QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      retentionPeriod: Duration.days(14),
    });
    this.queue = new SqsQueue(this, "Queue", {
      queueName: resourceName(props.name, props.stage),
      encryption: QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      visibilityTimeout: props.visibilityTimeout,
      deadLetterQueue: { queue: this.deadLetters, maxReceiveCount: 3 },
    });
    new Alarm(this, "DeadLetterAlarm", {
      stage: props.stage,
      name: `${props.name}DeadLetters`,
      description: `Messages in the ${props.name} dead-letter queue.`,
      metric: this.deadLetters.metricApproximateNumberOfMessagesVisible({
        period: ALARM_PERIOD,
        statistic: Stats.MAXIMUM,
      }),
      threshold: 0,
    });
  }
}
