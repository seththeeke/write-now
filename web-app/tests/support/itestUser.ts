import { randomBytes, randomUUID } from "node:crypto";
import {
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminInitiateAuthCommand,
  AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient,
} from "@aws-sdk/client-cognito-identity-provider";

/*
 * `itest-` users in the Test pool for integration tests that write
 * (docs/specs/04-web-app.md section 7). USER_POOL_ID and ITEST_CLIENT_ID come
 * from the stateful stack's outputs; the itest client allows the admin
 * password flow, which gives the test an ID token for API calls.
 */
export const POOL_ID = process.env["USER_POOL_ID"] ?? "";
const ITEST_CLIENT_ID = process.env["ITEST_CLIENT_ID"] ?? "";
export const WRITES = process.env["INTEGRATION_SCOPE"] === "stage" && POOL_ID.length > 0;

export interface ItestUser {
  email: string;
  password: string;
  idToken(): Promise<string>;
  remove(): Promise<void>;
}

export async function createItestUser(): Promise<ItestUser> {
  const cognito = new CognitoIdentityProviderClient({
    region: process.env["AWS_REGION"] ?? "us-east-1",
  });
  const email = `itest-${randomUUID()}@simulator.amazonses.com`;
  const password = `It${randomBytes(18).toString("base64url")}9a`;
  await cognito.send(
    new AdminCreateUserCommand({
      UserPoolId: POOL_ID,
      Username: email,
      MessageAction: "SUPPRESS",
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "email_verified", Value: "true" },
      ],
    }),
  );
  /* A test that deletes its account has deleted the user already. */
  const remove = async (): Promise<void> => {
    try {
      await cognito.send(new AdminDeleteUserCommand({ UserPoolId: POOL_ID, Username: email }));
    } catch (error: unknown) {
      if (!(error instanceof Error && error.name === "UserNotFoundException")) throw error;
    }
  };
  try {
    await cognito.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: POOL_ID,
        Username: email,
        Password: password,
        Permanent: true,
      }),
    );
  } catch (error: unknown) {
    await remove();
    throw error;
  }
  return {
    email,
    password,
    async idToken() {
      const result = await cognito.send(
        new AdminInitiateAuthCommand({
          UserPoolId: POOL_ID,
          ClientId: ITEST_CLIENT_ID,
          AuthFlow: "ADMIN_USER_PASSWORD_AUTH",
          AuthParameters: { USERNAME: email, PASSWORD: password },
        }),
      );
      const token = result.AuthenticationResult?.IdToken;
      if (token === undefined) throw new Error("The itest client returned no ID token.");
      return token;
    },
    remove,
  };
}
