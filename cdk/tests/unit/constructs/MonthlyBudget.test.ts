import { Topic } from "aws-cdk-lib/aws-sns";
import { describe, it } from "vitest";
import { MonthlyBudget } from "../../../lib/constructs/MonthlyBudget";
import { template, testStack } from "../../testApp";

describe("MonthlyBudget", () => {
  it("notifies the topic at 80% and 100% actual and 100% forecast", () => {
    const stack = testStack();
    const topic = new Topic(stack, "Topic");
    new MonthlyBudget(stack, "Budget", { budgetName: "WriteNow-Monthly", amountUsd: 25, topic });
    const notification = (type: string, threshold: number) => ({
      Notification: {
        NotificationType: type,
        ComparisonOperator: "GREATER_THAN",
        Threshold: threshold,
        ThresholdType: "PERCENTAGE",
      },
      Subscribers: [
        {
          SubscriptionType: "SNS",
          Address: { Ref: stack.getLogicalId(topic.node.defaultChild as never) },
        },
      ],
    });
    template(stack).hasResourceProperties("AWS::Budgets::Budget", {
      Budget: {
        BudgetName: "WriteNow-Monthly",
        BudgetType: "COST",
        TimeUnit: "MONTHLY",
        BudgetLimit: { Amount: 25, Unit: "USD" },
      },
      NotificationsWithSubscribers: [
        notification("ACTUAL", 80),
        notification("ACTUAL", 100),
        notification("FORECASTED", 100),
      ],
    });
  });
});
