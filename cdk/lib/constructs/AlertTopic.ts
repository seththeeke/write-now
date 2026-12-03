import { PolicyStatement, ServicePrincipal } from "aws-cdk-lib/aws-iam";
import { Topic } from "aws-cdk-lib/aws-sns";
import { EmailSubscription } from "aws-cdk-lib/aws-sns-subscriptions";
import { Construct } from "constructs";
import { acknowledge } from "../nag";

export interface AlertTopicProps {
  topicName: string;
  displayName: string;
  /** The alert address, or null for no email subscription. */
  email: string | null;
  /** The account whose AWS Budgets may publish. */
  account: string;
}

/**
 * An SNS topic for alarms, budget notices and pipeline failures, with SSL
 * enforced, an optional email subscription, and a policy that lets AWS Budgets
 * in this account publish (docs/standards/aws.md section 10).
 */
export class AlertTopic extends Construct {
  readonly topic: Topic;

  constructor(scope: Construct, id: string, props: AlertTopicProps) {
    super(scope, id);
    this.topic = new Topic(this, "Topic", {
      topicName: props.topicName,
      displayName: props.displayName,
      enforceSSL: true,
    });
    if (props.email !== null) this.topic.addSubscription(new EmailSubscription(props.email));
    this.topic.addToResourcePolicy(
      new PolicyStatement({
        actions: ["sns:Publish"],
        principals: [new ServicePrincipal("budgets.amazonaws.com")],
        resources: [this.topic.topicArn],
        conditions: { StringEquals: { "aws:SourceAccount": props.account } },
      }),
    );
    acknowledge(this.topic, [
      {
        id: "AwsSolutions-SNS2",
        reason:
          "Alerts carry no user data, and AWS Budgets cannot publish to a topic encrypted with the AWS managed key; a customer key costs more than the alerts justify.",
      },
    ]);
  }
}
