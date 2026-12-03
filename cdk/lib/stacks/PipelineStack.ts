import { Stack, type StackProps } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { CONFIG } from "../config";
import { AlertTopic } from "../constructs/AlertTopic";
import { DeliveryPipeline } from "../constructs/DeliveryPipeline";
import { MonthlyBudget } from "../constructs/MonthlyBudget";

export interface PipelineStackProps extends StackProps {
  /** The web build the stages publish. */
  webDistDir: string;
}

/**
 * Account-level delivery and cost controls (docs/standards/aws.md section 10):
 * the alert topic, the pipeline that deploys and verifies Test then Prod on a
 * daily schedule, its failure notifications, and the monthly budget.
 */
export class PipelineStack extends Stack {
  readonly alerts: AlertTopic;
  readonly delivery: DeliveryPipeline;

  constructor(scope: Construct, id: string, props: PipelineStackProps) {
    super(scope, id, props);
    this.alerts = new AlertTopic(this, "Alerts", {
      topicName: `${CONFIG.projectName}-Alerts`,
      displayName: "WriteNow alerts",
      email: CONFIG.alertEmail,
      account: this.account,
    });
    this.delivery = new DeliveryPipeline(this, "Delivery", {
      pipelineName: `${CONFIG.projectName}Pipeline`,
      alerts: this.alerts.topic,
      webDistDir: props.webDistDir,
    });
    new MonthlyBudget(this, "Budget", {
      budgetName: `${CONFIG.projectName}-Monthly`,
      amountUsd: CONFIG.budget.monthlyUsd,
      topic: this.alerts.topic,
    });
  }
}
