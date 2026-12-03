import { Stack, type StackProps } from "aws-cdk-lib";
import type { Construct } from "constructs";
import { isProd, type StageName } from "../config";
import { StageParameter } from "../constructs/StageParameter";

export interface StatefulStackProps extends StackProps {
  stage: StageName;
}

/**
 * Tables, the user pool, buckets with user data and secrets for one stage
 * (docs/standards/aws.md section 5). It holds only a stage marker parameter until
 * the first stateful resources (leg INF-1), because CloudFormation rejects an
 * empty template. Termination protection is on in Prod.
 */
export class StatefulStack extends Stack {
  constructor(scope: Construct, id: string, props: StatefulStackProps) {
    super(scope, id, { ...props, terminationProtection: isProd(props.stage) });
    new StageParameter(this, "StageMarker", {
      stage: props.stage,
      name: "stateful-stack",
      value: props.stage,
      description: "Marks the stage's stateful stack as deployed.",
    });
  }
}
