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
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it } from "vitest";
import { createCognitoIdentityProvider } from "../../../../src/service/identity/cognitoIdentityProvider";

const cognito = mockClient(CognitoIdentityProviderClient);
const missing = Object.assign(new Error("gone"), { name: "UserNotFoundException" });
const provider = () =>
  createCognitoIdentityProvider({
    userPoolId: "pool",
    client: () => new CognitoIdentityProviderClient({}),
  });

describe("Cognito identity provider", () => {
  beforeEach(() => {
    cognito.reset();
  });

  it("deletes and disables users by email, ignoring users already gone", async () => {
    cognito.on(AdminDeleteUserCommand).rejects(missing);
    cognito.on(AdminDisableUserCommand).resolves({});
    await provider().deleteUser("ada@example.test");
    await provider().disableUser("ada@example.test");
    expect(cognito.commandCalls(AdminDisableUserCommand)[0]?.args[0].input).toEqual({
      UserPoolId: "pool",
      Username: "ada@example.test",
    });
    cognito.on(AdminDeleteUserCommand).rejects(new Error("throttled"));
    await expect(provider().deleteUser("ada@example.test")).rejects.toThrow("throttled");
  });

  it("finds users", async () => {
    cognito.on(AdminGetUserCommand, { Username: "here@example.test" }).resolves({});
    cognito.on(AdminGetUserCommand, { Username: "gone@example.test" }).rejects(missing);
    cognito
      .on(AdminGetUserCommand, { Username: "error@example.test" })
      .rejects(new Error("throttled"));
    expect(await provider().hasUser("here@example.test")).toBe(true);
    expect(await provider().hasUser("gone@example.test")).toBe(false);
    await expect(provider().hasUser("error@example.test")).rejects.toThrow("throttled");
  });

  it("creates a migrated user without an invitation, with a random password and a required reset", async () => {
    cognito
      .on(AdminCreateUserCommand)
      .resolves({ User: { Attributes: [{ Name: "sub", Value: "s1" }] } });
    cognito.on(AdminSetUserPasswordCommand).resolves({});
    cognito.on(AdminResetUserPasswordCommand).resolves({});
    expect(await provider().createMigratedUser("ada@example.test")).toBe("s1");
    expect(cognito.commandCalls(AdminCreateUserCommand)[0]?.args[0].input).toMatchObject({
      MessageAction: "SUPPRESS",
      UserAttributes: [
        { Name: "email", Value: "ada@example.test" },
        { Name: "email_verified", Value: "true" },
      ],
    });
    expect(cognito.commandCalls(AdminSetUserPasswordCommand)[0]?.args[0].input.Permanent).toBe(
      true,
    );
    expect(cognito.commandCalls(AdminResetUserPasswordCommand)).toHaveLength(1);
    cognito.on(AdminCreateUserCommand).resolves({});
    await expect(provider().createMigratedUser("bea@example.test")).rejects.toThrow("no sub");
  });

  it("lists the legacy pool page by page", async () => {
    cognito
      .on(ListUsersCommand)
      .resolvesOnce({
        Users: [
          {
            Attributes: [
              { Name: "email", Value: "Ada@Example.test" },
              { Name: "email_verified", Value: "true" },
            ],
          },
          { Attributes: [] },
          {},
        ],
        PaginationToken: "next",
      })
      .resolvesOnce({ Users: [{ Attributes: [{ Name: "email", Value: "bea@example.test" }] }] })
      .resolves({});
    expect(await provider().legacyUsers("legacy")).toEqual([
      { email: "ada@example.test", emailVerified: true },
      { email: "bea@example.test", emailVerified: false },
    ]);
    expect(cognito.commandCalls(ListUsersCommand)[1]?.args[0].input).toEqual({
      UserPoolId: "legacy",
      PaginationToken: "next",
    });
    expect(await provider().legacyUsers("legacy")).toEqual([]);
    expect((await provider().status()).detail).toContain("pool");
    expect(createCognitoIdentityProvider({ userPoolId: "p" })).toHaveProperty("deleteUser");
  });
});
