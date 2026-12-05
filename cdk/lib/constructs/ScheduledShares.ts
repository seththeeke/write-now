import { Duration, Stack } from "aws-cdk-lib";
import { Stats } from "aws-cdk-lib/aws-cloudwatch";
import { PolicyStatement, Role, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Queue as SqsQueue, QueueEncryption } from "aws-cdk-lib/aws-sqs";
import { Construct } from "constructs";
import { CONFIG, resourceName, type StageName } from "../config";
import { acknowledge } from "../nag";
import { Alarm, ALARM_PERIOD } from "./Alarm";
import { Function } from "./Function";

export interface ScheduledSharesProps {
  stage: StageName;
  /** The environment the controller shares with: tables, uploads bucket and the rest. */
  environment: Record<string, string>;
}

/**
 * Scheduled shares (docs/specs/03-backend.md sections 2.10 and 5): the
 * `scheduledShare` controller, the role EventBridge Scheduler assumes to invoke
 * only it, and the dead-letter queue a share lands in after its retries, which
 * alarms. Bundles that create or cancel schedules connect to it.
 */
export class ScheduledShares extends Construct {
  readonly controller: Function;
  readonly role: Role;
  readonly deadLetters: SqsQueue;

  constructor(scope: Construct, id: string, props: ScheduledSharesProps) {
    super(scope, id);
    this.controller = new Function(this, "Controller", {
      stage: props.stage,
      name: "ScheduledShare",
      entry: "controller/scheduled/scheduledShare/handler.ts",
      description: "Shares a letter when its schedule runs",
      timeout: Duration.seconds(30),
      environment: props.environment,
    });
    this.deadLetters = new SqsQueue(this, "DeadLetters", {
      queueName: resourceName("ScheduledSharesDLQ", props.stage),
      encryption: QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      retentionPeriod: Duration.days(14),
    });
    acknowledge(this.deadLetters, [
      {
        id: "AwsSolutions-SQS3",
        reason:
          "This queue is the dead-letter queue of the share schedules; it has none of its own.",
      },
    ]);
    new Alarm(this, "DeadLetterAlarm", {
      stage: props.stage,
      name: "ScheduledSharesDeadLetters",
      description: "Scheduled shares that failed after their retries.",
      metric: this.deadLetters.metricApproximateNumberOfMessagesVisible({
        period: ALARM_PERIOD,
        statistic: Stats.MAXIMUM,
      }),
      threshold: 0,
    });
    this.role = new Role(this, "SchedulerRole", {
      roleName: resourceName("ShareSchedulerRole", props.stage),
      assumedBy: new ServicePrincipal("scheduler.amazonaws.com"),
      description: "Lets EventBridge Scheduler run scheduled shares",
    });
    this.controller.function.grantInvoke(this.role);
    this.deadLetters.grantSendMessages(this.role);
    acknowledge(this.role, [
      {
        id: "AwsSolutions-IAM5",
        reason:
          "The role invokes only the scheduledShare controller; aws-cdk-lib adds its versions (`:*`) to the grant.",
      },
    ]);
  }

  /**
   * Gives a function the schedule settings and lets it delete share schedules,
   * and with `create`, create them and pass the scheduler role.
   */
  connect(bundle: Function, create: boolean): void {
    const fn = bundle.function;
    fn.addEnvironment("SCHEDULE_TARGET_ARN", this.controller.function.functionArn);
    fn.addEnvironment("SCHEDULER_ROLE_ARN", this.role.roleArn);
    fn.addEnvironment("SCHEDULE_DLQ_ARN", this.deadLetters.queueArn);
    const schedules = Stack.of(this).formatArn({
      service: "scheduler",
      resource: "schedule",
      resourceName: `default/${CONFIG.projectName}-Share-*`,
    });
    bundle.role.addToPrincipalPolicy(
      new PolicyStatement({
        actions: create
          ? ["scheduler:CreateSchedule", "scheduler:DeleteSchedule"]
          : ["scheduler:DeleteSchedule"],
        resources: [schedules],
      }),
    );
    if (create) {
      bundle.role.addToPrincipalPolicy(
        new PolicyStatement({ actions: ["iam:PassRole"], resources: [this.role.roleArn] }),
      );
    }
    acknowledge(bundle.role, [
      {
        id: "AwsSolutions-IAM5",
        reason:
          "Each letter has its own schedule, WriteNow-Share-<letterId>, so the actions name that prefix.",
      },
    ]);
  }
}
