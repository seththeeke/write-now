import { Duration, Stack } from "aws-cdk-lib";
import { Rule, Schedule, type CronOptions } from "aws-cdk-lib/aws-events";
import { LambdaFunction } from "aws-cdk-lib/aws-events-targets";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";
import { resourceName, type StageName } from "../config";
import { Function } from "./Function";

export interface ScheduledJobProps {
  stage: StageName;
  name: string;
  entry: string;
  description: string;
  /** When the job runs, in UTC. */
  cron: CronOptions;
  environment: Record<string, string>;
}

/** A function an EventBridge rule runs on a schedule (docs/specs/03-backend.md section 5). */
export class ScheduledJob extends Construct {
  readonly job: Function;

  constructor(scope: Construct, id: string, props: ScheduledJobProps) {
    super(scope, id);
    this.job = new Function(this, "Job", {
      stage: props.stage,
      name: props.name,
      entry: props.entry,
      description: props.description,
      timeout: Duration.minutes(1),
      environment: props.environment,
    });
    new Rule(this, "Schedule", {
      ruleName: resourceName(`${props.name}Schedule`, props.stage),
      schedule: Schedule.cron(props.cron),
      targets: [new LambdaFunction(this.job.function, { retryAttempts: 2 })],
    });
  }
}

/** Lets a function send email from the domain's SES identity. */
export function grantSendEmail(fn: Function, emailDomain: string): void {
  fn.role.addToPrincipalPolicy(
    new PolicyStatement({
      actions: ["ses:SendEmail"],
      resources: [
        Stack.of(fn).formatArn({ service: "ses", resource: "identity", resourceName: emailDomain }),
      ],
    }),
  );
}
