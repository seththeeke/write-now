import { RemovalPolicy } from "aws-cdk-lib";
import type { IGrantable } from "aws-cdk-lib/aws-iam";
import { Secret as SecretsManagerSecret } from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";
import { resourceName, type StageName } from "../config";
import { acknowledge } from "../nag";

export interface SecretProps {
  stage: StageName;
  /** Base name; the secret is `<Project>-<base>-<Stage>`. */
  name: string;
  description: string;
  /** The runbook the owner follows to write the value (docs/specs/02-infrastructure.md section 2.5). */
  runbook: string;
}

/**
 * A Secrets Manager secret created empty and retained on deletion. The owner
 * writes its value once from the named runbook; it never appears in the
 * repository or a template.
 */
export class Secret extends Construct {
  readonly secret: SecretsManagerSecret;

  constructor(scope: Construct, id: string, props: SecretProps) {
    super(scope, id);
    this.secret = new SecretsManagerSecret(this, "Secret", {
      secretName: resourceName(props.name, props.stage),
      description: `${props.description} Value written by the owner (${props.runbook}).`,
      removalPolicy: RemovalPolicy.RETAIN,
    });
    acknowledge(this.secret, [
      {
        id: "AwsSolutions-SMG4",
        reason:
          "The value is a key the owner creates outside AWS (App Store, push signing keys); the owner rotates it by following the runbook.",
      },
    ]);
  }

  /** Read access for one function's role. */
  grantRead(grantee: IGrantable): void {
    this.secret.grantRead(grantee);
  }
}
