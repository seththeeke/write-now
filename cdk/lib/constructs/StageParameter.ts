import { StringParameter } from "aws-cdk-lib/aws-ssm";
import { Construct } from "constructs";
import { CONFIG, type StageName } from "../config";

export interface StageParameterProps {
  stage: StageName;
  name: string;
  value: string;
  description: string;
}

/** An SSM parameter at `/<slug>/<stage>/<name>`, for stage values other tools read. */
export class StageParameter extends Construct {
  readonly parameter: StringParameter;

  constructor(scope: Construct, id: string, props: StageParameterProps) {
    super(scope, id);
    this.parameter = new StringParameter(this, "Parameter", {
      parameterName: `/${CONFIG.projectSlug}/${props.stage.toLowerCase()}/${props.name}`,
      stringValue: props.value,
      description: props.description,
    });
  }
}
