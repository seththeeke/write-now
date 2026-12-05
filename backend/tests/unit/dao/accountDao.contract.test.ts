import { describe, expect, it } from "vitest";
import type { AccountDao } from "../../../src/dao/account/accountDao";
import { createDynamoAccountDao } from "../../../src/dao/account/dynamoAccountDao";
import { createInMemoryAccountDao } from "../../../src/dao/account/inMemoryAccountDao";
import { AccountSchema, type Account } from "../../../src/models/account";
import { createFakeDynamo, FAKE_TABLES } from "../../support/fakeDynamo";

const account = (id: string, email: string, sub?: string): Account =>
  AccountSchema.parse({
    id,
    username: email,
    email,
    membershipType: "FREE",
    createdTimestamp: 1,
    emailPreferences: "true",
    ...(sub === undefined ? {} : { authenticationReferenceId: sub }),
  });

const implementations: [string, () => AccountDao][] = [
  ["in-memory", () => createInMemoryAccountDao()],
  [
    "DynamoDB",
    () => {
      const fake = createFakeDynamo(FAKE_TABLES);
      return createDynamoAccountDao({
        client: () => fake,
        accountTable: "accounts",
        libraryTable: "library",
      });
    },
  ],
];

describe.each(implementations)("AccountDao contract: %s", (_name, build) => {
  it("deletes an account with its email claim, leaving another account's claim", async () => {
    const dao = build();
    await dao.createWithClaim(account("d1", "gone@example.test"));
    await dao.delete({ id: "d1", email: "Gone@example.test" });
    expect(await dao.get("d1")).toBeUndefined();
    await dao.createWithClaim(account("d2", "gone@example.test"));
    await dao.delete({ id: "d3", email: "gone@example.test" });
    await dao.delete({ id: "d4" });
    await expect(dao.createWithClaim(account("d5", "gone@example.test"))).rejects.toMatchObject({
      code: "EMAIL_TAKEN",
    });
  });

  it("creates with an email claim, finds by id, sub and email, and refuses a second claim", async () => {
    const dao = build();
    await dao.createWithClaim(account("a1", "ada@example.com", "sub-1"));
    expect((await dao.get("a1"))?.email).toBe("ada@example.com");
    expect((await dao.findByAuthReference("sub-1"))?.id).toBe("a1");
    expect((await dao.findByEmail("ADA@example.com"))?.id).toBe("a1");
    expect(await dao.get("missing")).toBeUndefined();
    expect(await dao.findByAuthReference("nobody")).toBeUndefined();
    await expect(dao.createWithClaim(account("a2", "ada@example.com"))).rejects.toMatchObject({
      code: "EMAIL_TAKEN",
    });
    expect(await dao.get("a2")).toBeUndefined();
  });

  it("updates named attributes only, removes undefined ones, and guards the auth reference", async () => {
    const dao = build();
    await dao.createWithClaim(account("a1", "ada@example.com"));
    await dao.ensureClaim({ id: "a1", email: "ada@example.com" });
    const linked = await dao.update(
      "a1",
      { authenticationReferenceId: "sub-9", linkedAt: 5, firstName: "Ada" },
      null,
    );
    expect(linked).toMatchObject({
      authenticationReferenceId: "sub-9",
      linkedAt: 5,
      firstName: "Ada",
      emailPreferences: "true",
    });
    await expect(
      dao.update("a1", { authenticationReferenceId: "sub-x" }, null),
    ).rejects.toMatchObject({ code: "ACCOUNT_CHANGED" });
    const cleared = await dao.update("a1", { firstName: undefined }, "sub-9");
    expect(cleared.firstName).toBeUndefined();
    expect(cleared.authenticationReferenceId).toBe("sub-9");
    await expect(dao.update("nope", { firstName: "x" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("writes a missing claim for an existing account, which then blocks a new account on that email", async () => {
    const dao = build();
    await dao.ensureClaim({ id: "legacy-1", email: "Old@Example.com" });
    await expect(dao.createWithClaim(account("a3", "old@example.com"))).rejects.toMatchObject({
      code: "EMAIL_TAKEN",
    });
    await dao.ensureClaim({ id: "legacy-2", email: undefined });
    await expect(
      dao.createWithClaim(AccountSchema.parse({ id: "a4", username: "x", createdTimestamp: 1 })),
    ).rejects.toMatchObject({
      code: "EMAIL_TAKEN",
    });
  });
});
