import { CfnBudget } from "aws-cdk-lib/aws-budgets";
import type { ITopic } from "aws-cdk-lib/aws-sns";
import { Construct } from "constructs";

export interface MonthlyBudgetProps {
  budgetName: string;
  amountUsd: number;
  topic: ITopic;
}

/** Notifications at 80% actual, 100% actual and 100% forecast (docs/standards/aws.md section 9). */
export const BUDGET_THRESHOLDS = [
  ["ACTUAL", 80],
  ["ACTUAL", 100],
  ["FORECASTED", 100],
] as const;

/** The account's monthly cost budget, notifying the alert topic. */
export class MonthlyBudget extends Construct {
  constructor(scope: Construct, id: string, props: MonthlyBudgetProps) {
    super(scope, id);
    new CfnBudget(this, "Budget", {
      budget: {
        budgetName: props.budgetName,
        budgetType: "COST",
        timeUnit: "MONTHLY",
        budgetLimit: { amount: props.amountUsd, unit: "USD" },
      },
      notificationsWithSubscribers: BUDGET_THRESHOLDS.map(([notificationType, threshold]) => ({
        notification: {
          notificationType,
          comparisonOperator: "GREATER_THAN",
          threshold,
          thresholdType: "PERCENTAGE",
        },
        subscribers: [{ subscriptionType: "SNS", address: props.topic.topicArn }],
      })),
    });
  }
}
