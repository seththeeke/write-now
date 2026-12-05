import { randomBytes } from "node:crypto";
import {
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminDisableUserCommand,
  AdminGetUserCommand,
  AdminResetUserPasswordCommand,
  AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient,
  ListUsersCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import type { IdentityProvider, LegacyUser } from "./identityProvider";

let shared: CognitoIdentityProviderClient | undefined;
const defaultClient = (): CognitoIdentityProviderClient =>
  (shared ??= new CognitoIdentityProviderClient({}));

const isMissing = (error: unknown): boolean =>
  error instanceof Error && error.name === "UserNotFoundException";

/** A password nobody knows: the user sets their own through the reset code. */
const randomPassword = (): string => `Wn-${randomBytes(24).toString("base64url")}9a`;

/** The identity provider over the stage's Cognito pool (docs/specs/03-backend.md sections 2.1 and 6). */
export function createCognitoIdentityProvider(options: {
  userPoolId: string;
  client?: () => Pick<CognitoIdentityProviderClient, "send">;
}): IdentityProvider {
  const client = options.client ?? defaultClient;
  const UserPoolId = options.userPoolId;
  const ignoreMissing = async (send: () => Promise<unknown>): Promise<void> => {
    try {
      await send();
    } catch (error: unknown) {
      if (!isMissing(error)) throw error;
    }
  };
  return {
    disableUser: (email) =>
      ignoreMissing(() =>
        client().send(new AdminDisableUserCommand({ UserPoolId, Username: email })),
      ),
    deleteUser: (email) =>
      ignoreMissing(() =>
        client().send(new AdminDeleteUserCommand({ UserPoolId, Username: email })),
      ),
    async hasUser(email) {
      try {
        await client().send(new AdminGetUserCommand({ UserPoolId, Username: email }));
        return true;
      } catch (error: unknown) {
        if (isMissing(error)) return false;
        throw error;
      }
    },
    async createMigratedUser(email) {
      const created = await client().send(
        new AdminCreateUserCommand({
          UserPoolId,
          Username: email,
          MessageAction: "SUPPRESS",
          UserAttributes: [
            { Name: "email", Value: email },
            { Name: "email_verified", Value: "true" },
          ],
        }),
      );
      await client().send(
        new AdminSetUserPasswordCommand({
          UserPoolId,
          Username: email,
          Password: randomPassword(),
          Permanent: true,
        }),
      );
      await client().send(new AdminResetUserPasswordCommand({ UserPoolId, Username: email }));
      const sub = created.User?.Attributes?.find((attribute) => attribute.Name === "sub")?.Value;
      if (sub === undefined) throw new Error("The created user has no sub.");
      return sub;
    },
    async legacyUsers(legacyPoolId) {
      const users: LegacyUser[] = [];
      let PaginationToken: string | undefined;
      do {
        const page = await client().send(
          new ListUsersCommand({
            UserPoolId: legacyPoolId,
            ...(PaginationToken === undefined ? {} : { PaginationToken }),
          }),
        );
        for (const user of page.Users ?? []) {
          const attribute = (name: string) =>
            user.Attributes?.find((item) => item.Name === name)?.Value;
          const email = attribute("email");
          if (email !== undefined)
            users.push({
              email: email.toLowerCase(),
              emailVerified: attribute("email_verified") === "true",
            });
        }
        PaginationToken = page.PaginationToken;
      } while (PaginationToken !== undefined);
      return users;
    },
    status: () => Promise.resolve({ available: true, detail: `Cognito pool ${UserPoolId}.` }),
  };
}
