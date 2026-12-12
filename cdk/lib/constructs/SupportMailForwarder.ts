import { Duration, Stack } from "aws-cdk-lib";
import { Stats } from "aws-cdk-lib/aws-cloudwatch";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { SqsDestination } from "aws-cdk-lib/aws-lambda-destinations";
import { Topic } from "aws-cdk-lib/aws-sns";
import { LambdaSubscription } from "aws-cdk-lib/aws-sns-subscriptions";
import { Queue, QueueEncryption } from "aws-cdk-lib/aws-sqs";
import { Construct } from "constructs";
import { resourceName, type StageName } from "../config";
import { acknowledge } from "../nag";
import { Alarm, ALARM_PERIOD } from "./Alarm";
import { Function } from "./Function";
import { grantSendEmail } from "./ScheduledJob";

/** The hand-built inbound support mail resources the forwarder reads (docs/legacy/README.md section 2.2). */
export const SUPPORT_MAIL_TOPIC = "SupportEmailForwardingTopic";
export const SUPPORT_MAIL_BUCKET = "write-now-support-email-bucket";

export interface SupportMailForwarderProps {
  stage: StageName;
  /** The SES identity the forward is sent from. */
  emailDomain: string;
  /** The owner's address every forward goes to. */
  forwardTo: string;
}

/**
 * Readable forwarding of support mail (docs/specs/11-support-mail-forwarding.md
 * section 5): the `supportMail` controller subscribed to the hand-built topic, which
 * stays outside every stack, reading the hand-built bucket for messages over 150 KB.
 * After SNS's retries a failed event goes to a dead-letter queue with an alarm.
 */
export class SupportMailForwarder extends Construct {
  readonly forwarder: Function;
  readonly deadLetters: Queue;

  constructor(scope: Construct, id: string, props: SupportMailForwarderProps) {
    super(scope, id);
    this.deadLetters = new Queue(this, "DeadLetters", {
      queueName: resourceName("SupportMailDLQ", props.stage),
      encryption: QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      retentionPeriod: Duration.days(14),
    });
    acknowledge(this.deadLetters, [
      {
        id: "AwsSolutions-SQS3",
        reason:
          "This queue is the forwarder's failure destination, the last stop for an event, so it has no dead-letter queue of its own.",
      },
    ]);
    this.forwarder = new Function(this, "Forwarder", {
      stage: props.stage,
      name: "SupportMail",
      entry: "controller/sns/supportMail/handler.ts",
      description: "Forwards mail sent to support as a readable email to the owner",
      memorySize: 512,
      timeout: Duration.seconds(60),
      environment: { SUPPORT_FORWARD_TO: props.forwardTo, SUPPORT_MAIL_BUCKET },
    });
    this.forwarder.function.configureAsyncInvoke({
      retryAttempts: 2,
      onFailure: new SqsDestination(this.deadLetters),
    });
    grantSendEmail(this.forwarder, props.emailDomain);
    this.forwarder.role.addToPrincipalPolicy(
      new PolicyStatement({
        actions: ["s3:GetObject"],
        resources: [`arn:aws:s3:::${SUPPORT_MAIL_BUCKET}/*`],
      }),
    );
    acknowledge(this.forwarder.role, [
      {
        id: "AwsSolutions-IAM5",
        reason:
          "SES stores each message under its message id, unknown until it arrives; the bucket holds only support mail and the grant is read-only.",
      },
    ]);
    const topic = Topic.fromTopicArn(
      this,
      "Topic",
      Stack.of(this).formatArn({ service: "sns", resource: SUPPORT_MAIL_TOPIC }),
    );
    topic.addSubscription(new LambdaSubscription(this.forwarder.function));
    new Alarm(this, "DeadLetterAlarm", {
      stage: props.stage,
      name: "SupportMailDeadLetters",
      description: "Support mail that failed to forward after every retry.",
      metric: this.deadLetters.metricApproximateNumberOfMessagesVisible({
        period: ALARM_PERIOD,
        statistic: Stats.MAXIMUM,
      }),
      threshold: 0,
    });
  }
}
