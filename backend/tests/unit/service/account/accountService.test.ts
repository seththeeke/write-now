import { describe, expect, it, vi } from "vitest";
import { createInMemoryAccountDao } from "../../../../src/dao/account/inMemoryAccountDao";
import { createInMemoryLetterDao } from "../../../../src/dao/letter/inMemoryLetterDao";
import { AccountSchema } from "../../../../src/models/account";
import type { Caller } from "../../../../src/models/caller";
import { ConflictError } from "../../../../src/models/errors";
import {
  createAccountService,
  CURRENT_TERMS_VERSION,
  emailPreferences,
} from "../../../../src/service/account/accountService";
import { memoryLogger } from "../../../support/events";

const caller = (sub: string, email = "ada@example.com", verified = true): Caller => ({
  sub,
  email,
  emailVerified: verified,
  groups: [],
  tier: "USER",
});

function setup(systemAccountId: string | undefined = "system") {
  const accounts = createInMemoryAccountDao();
  const letters = createInMemoryLetterDao();
  let clock = 1000;
  let id = 0;
  const service = createAccountService({
    accounts,
    letters,
    now: () => clock,
    newId: () => `id-${String((id += 1))}`,
    systemAccountId,
    log: memoryLogger().log,
  });
  return { service, accounts, letters, tick: (ms: number) => (clock += ms) };
}

describe("AccountService.resolve", () => {
  it("creates an account with its claim and sends the welcome letter on first sign-in", async () => {
    const { service, accounts, letters } = setup();
    const account = await service.resolve(caller("s1"));
    expect(account).toMatchObject({
      id: "id-1",
      email: "ada@example.com",
      username: "ada@example.com",
      membershipType: "FREE",
      authenticationReferenceId: "s1",
      createdTimestamp: 1000,
    });
    expect((await accounts.findByEmail("ada@example.com"))?.id).toBe("id-1");
    expect(await letters.get("id-2")).toMatchObject({
      accountId: "system",
      receiverEmail: "ada@example.com",
      title: "Welcome to WriteNow",
    });
  });

  it("finds by sub next time, caching for five minutes", async () => {
    const { service, accounts, tick } = setup();
    await service.resolve(caller("s1"));
    const spy = vi.spyOn(accounts, "findByAuthReference");
    await service.resolve(caller("s1"));
    expect(spy).not.toHaveBeenCalled();
    tick(5 * 60 * 1000);
    expect((await service.resolve(caller("s1"))).id).toBe("id-1");
    expect(spy).toHaveBeenCalledOnce();
  });

  it("links a migrated account by verified email, conditional on its old reference", async () => {
    const { service, accounts } = setup(undefined);
    await accounts.createWithClaim(
      AccountSchema.parse({
        id: "legacy",
        username: "ada",
        email: "ada@example.com",
        createdTimestamp: 1,
        authenticationReferenceId: "old-sub",
      }),
    );
    const linked = await service.resolve(caller("new-sub"));
    expect(linked).toMatchObject({
      id: "legacy",
      authenticationReferenceId: "new-sub",
      linkedAt: 1000,
    });
  });

  it("refuses an unverified or missing email", async () => {
    const { service } = setup();
    await expect(service.resolve(caller("s1", "ada@example.com", false))).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(
      service.resolve({ sub: "s2", emailVerified: true, groups: [], tier: "USER" }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("links to the winner when a concurrent first request created the account", async () => {
    const { service, accounts } = setup();
    const winner = AccountSchema.parse({
      id: "winner",
      username: "ada",
      email: "ada@example.com",
      createdTimestamp: 1,
      authenticationReferenceId: "s1",
    });
    vi.spyOn(accounts, "findByEmail")
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(winner);
    vi.spyOn(accounts, "createWithClaim").mockRejectedValueOnce(
      new ConflictError("taken", "EMAIL_TAKEN"),
    );
    expect((await service.resolve(caller("s1"))).id).toBe("winner");
  });

  it("links the winner to this sub when another sub created it, and rethrows other failures", async () => {
    const { service, accounts } = setup();
    await accounts.createWithClaim(
      AccountSchema.parse({
        id: "winner",
        username: "ada",
        email: "ada@example.com",
        createdTimestamp: 1,
        authenticationReferenceId: "other",
      }),
    );
    vi.spyOn(accounts, "findByEmail").mockResolvedValueOnce(undefined);
    expect((await service.resolve(caller("s1"))).authenticationReferenceId).toBe("s1");

    const second = setup();
    vi.spyOn(second.accounts, "createWithClaim").mockRejectedValueOnce(new Error("throttled"));
    await expect(second.service.resolve(caller("s9", "z@z.co"))).rejects.toThrow("throttled");
    const third = setup();
    vi.spyOn(third.accounts, "createWithClaim").mockRejectedValueOnce(
      new ConflictError("taken", "EMAIL_TAKEN"),
    );
    await expect(third.service.resolve(caller("s8", "y@y.co"))).rejects.toMatchObject({
      code: "EMAIL_TAKEN",
    });
  });
});

describe("AccountService.me and updateMe", () => {
  it("maps legacy preferences, tier and terms", async () => {
    const { service } = setup();
    const account = await service.resolve(caller("s1"));
    expect(service.me(account, { ...caller("s1"), tier: "ADMIN" })).toEqual({
      id: "id-1",
      email: "ada@example.com",
      tier: "FREE",
      isAdmin: true,
      preferences: { emailOnShareConfirmation: true, emailOnReceived: true, emailOnOpened: true },
      currentTermsVersion: CURRENT_TERMS_VERSION,
      createdTimestamp: 1000,
    });
    expect(
      emailPreferences(
        AccountSchema.parse({
          id: "x",
          username: "x",
          createdTimestamp: 1,
          emailPreferences: "false",
          preferences: { emailOnOpened: true },
        }),
      ),
    ).toEqual({
      emailOnShareConfirmation: false,
      emailOnReceived: false,
      emailOnOpened: true,
    });
    const premium = AccountSchema.parse({
      id: "p",
      username: "p",
      createdTimestamp: 1,
      membershipType: "PREMIUM",
      firstName: "P",
      lastName: "Q",
      termsAcceptedVersion: "2026-01-01",
    });
    expect(service.me(premium, caller("p", "p@x.co"))).toMatchObject({
      tier: "PREMIUM",
      email: "p@x.co",
      firstName: "P",
      lastName: "Q",
      termsAcceptedVersion: "2026-01-01",
    });
  });

  it("updates names, terms and preferences, writing the legacy string alongside", async () => {
    const { service, accounts } = setup();
    const account = await service.resolve(caller("s1"));
    const me = await service.updateMe(account, caller("s1"), {
      firstName: "Ada",
      lastName: "L",
      termsAcceptedVersion: "2026-12-01",
      emailOnReceived: false,
    });
    expect(me).toMatchObject({
      firstName: "Ada",
      lastName: "L",
      termsAcceptedVersion: "2026-12-01",
      preferences: { emailOnReceived: false, emailOnOpened: true },
    });
    expect((await accounts.get("id-1"))?.emailPreferences).toBe("false");
    const update = vi.spyOn(accounts, "update");
    await service.updateMe(account, caller("s1"), {});
    expect(update).not.toHaveBeenCalled();
  });
});
