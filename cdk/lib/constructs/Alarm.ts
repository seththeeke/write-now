import { Duration, Stack } from "aws-cdk-lib";
import {
  Alarm as CloudWatchAlarm,
  ComparisonOperator,
  MathExpression,
  Metric,
  Stats,
  TreatMissingData,
  type IMetric,
} from "aws-cdk-lib/aws-cloudwatch";
import type { Table } from "aws-cdk-lib/aws-dynamodb";
import { SnsAction } from "aws-cdk-lib/aws-cloudwatch-actions";
import { Topic, type ITopic } from "aws-cdk-lib/aws-sns";
import { Construct } from "constructs";
import { CONFIG, resourceName, type StageName } from "../config";

export interface AlarmProps {
  stage: StageName;
  /** Base name; the alarm is `<Project>-<base>-<Stage>`. */
  name: string;
  description: string;
  metric: IMetric;
  /** The alarm fires when the metric is above this value. */
  threshold: number;
  /** Consecutive periods above the threshold; 1 by default. */
  evaluationPeriods?: number;
}

/** The pipeline stack's alert topic, `<Project>-Alerts`, referenced by name from any stack. */
export function alertTopic(scope: Construct): ITopic {
  const id = "AlertTopicRef";
  const stack = Stack.of(scope);
  const existing = stack.node.tryFindChild(id);
  if (existing !== undefined) return existing as ITopic;
  return Topic.fromTopicArn(
    stack,
    id,
    stack.formatArn({ service: "sns", resource: `${CONFIG.projectName}-Alerts` }),
  );
}

/** The period every operational alarm evaluates (docs/specs/02-infrastructure.md section 6). */
export const ALARM_PERIOD = Duration.minutes(5);

/**
 * A CloudWatch alarm on a metric being above a threshold, notifying the alert
 * topic when it fires and when it recovers. Missing data is not breaching, so
 * an idle stage stays quiet.
 */
export class Alarm extends Construct {
  readonly alarm: CloudWatchAlarm;

  constructor(scope: Construct, id: string, props: AlarmProps) {
    super(scope, id);
    this.alarm = new CloudWatchAlarm(this, "Alarm", {
      alarmName: resourceName(props.name, props.stage),
      alarmDescription: props.description,
      metric: props.metric,
      threshold: props.threshold,
      evaluationPeriods: props.evaluationPeriods ?? 1,
      comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: TreatMissingData.NOT_BREACHING,
    });
    const action = new SnsAction(alertTopic(this));
    this.alarm.addAlarmAction(action);
    this.alarm.addOkAction(action);
  }
}

export interface TableThrottleAlarmProps {
  stage: StageName;
  table: Table;
  /** The table's base name in the alarm name, such as `Library`. */
  name: string;
}

/** Any read or write throttle on a table in 5 minutes (docs/specs/02-infrastructure.md section 6). */
export class TableThrottleAlarm extends Construct {
  constructor(scope: Construct, id: string, props: TableThrottleAlarmProps) {
    super(scope, id);
    const options = { period: ALARM_PERIOD, statistic: Stats.SUM };
    new Alarm(this, "Throttles", {
      stage: props.stage,
      name: `${props.name}Throttles`,
      description: `DynamoDB throttled requests on ${props.name}.`,
      metric: new MathExpression({
        expression: "reads + writes",
        label: "Throttle events",
        period: ALARM_PERIOD,
        usingMetrics: {
          reads: props.table.metric("ReadThrottleEvents", options),
          writes: props.table.metric("WriteThrottleEvents", options),
        },
      }),
      threshold: 0,
    });
  }
}

/** The account's SES bounce rate above 4% (docs/specs/02-infrastructure.md section 6). */
export class SesBounceAlarm extends Construct {
  constructor(scope: Construct, id: string, props: { stage: StageName }) {
    super(scope, id);
    new Alarm(this, "BounceRate", {
      stage: props.stage,
      name: "SesBounceRate",
      description: "SES bounce rate above 4%; SES reviews accounts above 5% and pauses at 10%.",
      metric: new Metric({
        namespace: "AWS/SES",
        metricName: "Reputation.BounceRate",
        statistic: Stats.MAXIMUM,
        period: ALARM_PERIOD,
      }),
      threshold: 0.04,
    });
  }
}
