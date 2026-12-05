import { describe, expect, it } from "vitest";
import { createInMemoryAccountDao } from "../../../../src/dao/account/inMemoryAccountDao";
import type { Account } from "../../../../src/models/account";
import { createUserMigration } from "../../../../src/service/account/userMigration";
import { createRecordingPublisher } from "../../../../src/service/events/eventPublisher";
import { createInMemoryIdentityProvider } from "../../../../src/service/identity/identityProvider";
import { memoryLogger } from "../../../support/events";

const account = (id: string, email: string): Account =>
  ({
    id,
    email,
    username: id,
    createdTimestamp: 1,
    authenticationReferenceId: `legacy-${id}`,
  }) as Account;

describe("user migration", () => {
  it("links verified legacy users with accounts once, and skips the rest", async () => {
    const accounts = createInMemoryAccountDao();
    await accounts.createWithClaim(account("a1", "ada@example.test"));
    await accounts.createWithClaim(account("a2", "bea@example.test"));
    await accounts.createWithClaim(account("a3", "cy@example.test"));
    const identity = createInMemoryIdentityProvider();
    identity.users.set("cy@example.test", "already-here");
    identity.legacy.push(
      { email: "ada@example.test", emailVerified: true },
      { email: "bea@example.test", emailVerified: false },
      { email: "cy@example.test", emailVerified: true },
      { email: "nobody@example.test", emailVerified: true },
    );
    const events = createRecordingPublisher();
    const { log, entries } = memoryLogger();
    const migration = createUserMigration({ accounts, identity, events, now: () => 5, log });
    expect(await migration.migrate("pool")).toEqual({ linked: ["a1"], skipped: 3 });
    const linked = await accounts.get("a1");
    expect(linked).toMatchObject({
      linkedAt: 5,
      migratedAt: 5,
      authenticationReferenceId: identity.users.get("ada@example.test"),
    });
    expect(events.published).toEqual([
      expect.objectContaining({
        type: "AccountMigrated",
        accountId: "a1",
        email: "ada@example.test",
      }),
    ]);
    expect(await migration.migrate("pool")).toEqual({ linked: [], skipped: 4 });
    expect(events.published).toHaveLength(1);
    expect(JSON.stringify(entries())).not.toContain("@example.test");
  });

  it("deletes and disables users in the in-memory directory", async () => {
    const identity = createInMemoryIdentityProvider();
    await identity.createMigratedUser("Ada@Example.test");
    expect(await identity.hasUser("ada@example.test")).toBe(true);
    await identity.disableUser("ADA@example.test");
    expect(identity.disabled.has("ada@example.test")).toBe(true);
    await identity.deleteUser("ada@example.test");
    expect(await identity.hasUser("ada@example.test")).toBe(false);
    expect((await identity.status()).available).toBe(true);
  });
});
