import { randomBytes, randomUUID } from "node:crypto";
import {
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminInitiateAuthCommand,
  AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient,
} from "@aws-sdk/client-cognito-identity-provider";

/*
 * Integration users (docs/specs/03-backend.md section 7): created in the Test
 * pool with an `itest-` email at the SES mailbox simulator, signed in through
 * the pool's `itest` client, and deleted afterwards. USER_POOL_ID and
 * ITEST_CLIENT_ID come from the stateful stack's outputs.
 */
export interface ItestUser {
  email: string;
  idToken: string;
  delete(): Promise<void>;
}

export function itestEnvironment(
  env: NodeJS.ProcessEnv,
): { poolId: string; clientId: string; region: string } | undefined {
  const poolId = env["USER_POOL_ID"];
  const clientId = env["ITEST_CLIENT_ID"];
  if (
    poolId === undefined ||
    clientId === undefined ||
    poolId.length === 0 ||
    clientId.length === 0
  )
    return undefined;
  return { poolId, clientId, region: env["AWS_REGION"] ?? "us-east-1" };
}

export async function createItestUser(settings: {
  poolId: string;
  clientId: string;
  region: string;
}): Promise<ItestUser> {
  const cognito = new CognitoIdentityProviderClient({ region: settings.region });
  const email = `itest-${randomUUID()}@simulator.amazonses.com`;
  const password = `It${randomBytes(18).toString("base64url")}9a`;
  await cognito.send(
    new AdminCreateUserCommand({
      UserPoolId: settings.poolId,
      Username: email,
      MessageAction: "SUPPRESS",
      UserAttributes: [
        { Name: "email", Value: email },
        { Name: "email_verified", Value: "true" },
      ],
    }),
  );
  await cognito.send(
    new AdminSetUserPasswordCommand({
      UserPoolId: settings.poolId,
      Username: email,
      Password: password,
      Permanent: true,
    }),
  );
  const auth = await cognito.send(
    new AdminInitiateAuthCommand({
      UserPoolId: settings.poolId,
      ClientId: settings.clientId,
      AuthFlow: "ADMIN_USER_PASSWORD_AUTH",
      AuthParameters: { USERNAME: email, PASSWORD: password },
    }),
  );
  const idToken = auth.AuthenticationResult?.IdToken;
  if (idToken === undefined) throw new Error("The itest user did not receive an ID token.");
  return {
    email,
    idToken,
    /* A test that deletes its account has deleted the user already. */
    delete: async () => {
      try {
        await cognito.send(
          new AdminDeleteUserCommand({ UserPoolId: settings.poolId, Username: email }),
        );
      } catch (error: unknown) {
        if (!(error instanceof Error && error.name === "UserNotFoundException")) throw error;
      }
    },
  };
}
