import { randomBytes, randomUUID } from "node:crypto";
import {
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient,
} from "@aws-sdk/client-cognito-identity-provider";
import { expect, test } from "@playwright/test";

/*
 * Signs an `itest-` user in through the deployed site (docs/specs/04-web-app.md
 * section 7). It writes a user and an account, so it runs where
 * INTEGRATION_SCOPE is `stage` (Test); USER_POOL_ID comes from the stateful
 * stack's outputs.
 */
const poolId = process.env["USER_POOL_ID"] ?? "";
const writes = process.env["INTEGRATION_SCOPE"] === "stage" && poolId.length > 0;

test("an itest user signs in with email and password and reaches the library", async ({ page }) => {
  test.skip(!writes, "Writes run in Test only.");
  const cognito = new CognitoIdentityProviderClient({
    region: process.env["AWS_REGION"] ?? "us-east-1",
  });
  const email = `itest-${randomUUID()}@simulator.amazonses.com`;
  const password = `It${randomBytes(18).toString("base64url")}9a`;
  await cognito.send(
    new AdminCreateUserCommand({
      UserPoolId: poolId,
      Username: email,
      MessageAction: "SUPPRESS",
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "email_verified", Value: "true" },
      ],
    }),
  );
  try {
    await cognito.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: poolId,
        Username: email,
        Password: password,
        Permanent: true,
      }),
    );
    await page.goto("/signin");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByRole("button", { name: /I accept the terms/ }).click();
    await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
  } finally {
    await cognito.send(new AdminDeleteUserCommand({ UserPoolId: poolId, Username: email }));
  }
});
