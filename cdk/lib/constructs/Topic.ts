import { Alias } from "aws-cdk-lib/aws-kms";
import { Topic as SnsTopic } from "aws-cdk-lib/aws-sns";
import { Construct } from "constructs";
import { resourceName, type StageName } from "../config";

export interface TopicProps {
  stage: StageName;
  /** Base name; the topic is `<Project>-<base>-<Stage>`. */
  name: string;
}

/**
 * An SNS topic for domain events (docs/specs/03-backend.md section 2.6):
 * encrypted with the account's SNS key and reachable only over TLS.
 */
export class Topic extends Construct {
  readonly topic: SnsTopic;

  constructor(scope: Construct, id: string, props: TopicProps) {
    super(scope, id);
    this.topic = new SnsTopic(this, "Topic", {
      topicName: resourceName(props.name, props.stage),
      masterKey: Alias.fromAliasName(this, "SnsKey", "alias/aws/sns"),
      enforceSSL: true,
    });
  }
}
