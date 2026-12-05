import { Duration, Stack } from "aws-cdk-lib";
import type { IUserPool } from "aws-cdk-lib/aws-cognito";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";
import type { StageName } from "../config";
import { acknowledge } from "../nag";
import { Function } from "./Function";

export interface UserMigrationProps {
  stage: StageName;
  pool: IUserPool;
  environment: Record<string, string>;
}

/**
 * The `migrateUsers` job (docs/specs/03-backend.md section 2.1 rule 4), which the
 * cutover invokes with the legacy pool's id: it lists that pool and creates users
 * in the stage pool.
 */
export class UserMigration extends Construct {
  readonly job: Function;

  constructor(scope: Construct, id: string, props: UserMigrationProps) {
    super(scope, id);
    this.job = new Function(this, "Job", {
      stage: props.stage,
      name: "MigrateUsers",
      entry: "controller/direct/migrateUsers/handler.ts",
      description: "Moves legacy users into the stage's user pool",
      timeout: Duration.minutes(15),
      environment: { ...props.environment, USER_POOL_ID: props.pool.userPoolId },
    });
    props.pool.grant(
      this.job.role,
      "cognito-idp:AdminCreateUser",
      "cognito-idp:AdminSetUserPassword",
      "cognito-idp:AdminResetUserPassword",
      "cognito-idp:AdminGetUser",
    );
    this.job.role.addToPrincipalPolicy(
      new PolicyStatement({
        actions: ["cognito-idp:ListUsers"],
        resources: [
          Stack.of(this).formatArn({
            service: "cognito-idp",
            resource: "userpool",
            resourceName: "*",
          }),
        ],
      }),
    );
    acknowledge(this.job.role, [
      {
        id: "AwsSolutions-IAM5",
        reason:
          "The legacy pool was made by hand and its id reaches the job only at the cutover, so ListUsers names every pool.",
      },
    ]);
  }
}
