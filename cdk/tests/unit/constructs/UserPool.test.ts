import { Match } from "aws-cdk-lib/assertions";
import { describe, expect, it } from "vitest";
import { CLIENT_NAMES, UserPool } from "../../../lib/constructs/UserPool";
import { findings } from "../../../lib/nag";
import { template, testStack } from "../../testApp";

describe("UserPool", () => {
  it.each([
    ["Test", false],
    ["Prod", true],
  ] as const)(
    "in %s: email sign-in, SES email, Essentials, deletion protection %s",
    (stage, prod) => {
      const stack = testStack();
      const pool = new UserPool(stack, "Users", {
        stage,
        emailDomain: "writenow.social",
        region: "us-east-1",
      });
      const t = template(stack);
      t.hasResource("AWS::Cognito::UserPool", {
        DeletionPolicy: "Retain",
        Properties: Match.objectLike({
          UserPoolName: `WriteNow-Users-${stage}`,
          UsernameAttributes: ["email"],
          AutoVerifiedAttributes: ["email"],
          UsernameConfiguration: { CaseSensitive: false },
          UserPoolTier: "ESSENTIALS",
          DeletionProtection: prod ? "ACTIVE" : "INACTIVE",
          AdminCreateUserConfig: { AllowAdminCreateUserOnly: false },
          AccountRecoverySetting: { RecoveryMechanisms: [{ Name: "verified_email", Priority: 1 }] },
          Policies: {
            PasswordPolicy: Match.objectLike({
              MinimumLength: 8,
              RequireLowercase: true,
              RequireUppercase: true,
              RequireNumbers: true,
              RequireSymbols: false,
            }),
          },
          EmailConfiguration: Match.objectLike({
            EmailSendingAccount: "DEVELOPER",
            From: "WriteNow <noreply@writenow.social>",
            ReplyToEmailAddress: "support@writenow.social",
          }),
          LambdaConfig: Match.absent(),
        }),
      });
      expect(Object.keys(pool.clients)).toEqual([...CLIENT_NAMES]);
      for (const name of CLIENT_NAMES) {
        t.hasResourceProperties("AWS::Cognito::UserPoolClient", {
          ClientName: name,
          GenerateSecret: false,
          ExplicitAuthFlows: ["ALLOW_USER_SRP_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"],
          AccessTokenValidity: 60,
          RefreshTokenValidity: 43200,
          EnableTokenRevocation: true,
          PreventUserExistenceErrors: "ENABLED",
          AllowedOAuthFlowsUserPoolClient: false,
        });
      }
      t.hasResourceProperties("AWS::Cognito::UserPoolGroup", { GroupName: "admin" });
      expect(findings(stack)).toEqual([]);
    },
  );

  it("adds the itest client with the admin password flow only when asked", () => {
    const stack = testStack();
    const pool = new UserPool(stack, "Users", {
      stage: "Test",
      emailDomain: "writenow.social",
      region: "us-east-1",
      itestClient: true,
    });
    expect(pool.audiences).toHaveLength(3);
    template(stack).hasResourceProperties("AWS::Cognito::UserPoolClient", {
      ClientName: "itest",
      ExplicitAuthFlows: Match.arrayWith(["ALLOW_ADMIN_USER_PASSWORD_AUTH"]),
    });
    const plain = new UserPool(testStack(), "Users", {
      stage: "Prod",
      emailDomain: "writenow.social",
      region: "us-east-1",
    });
    expect(plain.itestClient).toBeUndefined();
    expect(plain.audiences).toHaveLength(2);
  });
});
