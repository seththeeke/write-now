import { describe, expect, it } from "vitest";
import { DEMO_USERS, LOCAL_SYSTEM_ACCOUNT_ID, seed } from "../../../src/local/seeds";
import { createStorage, TEST_TABLES } from "../../../src/local/storage";

describe("local storage", () => {
  it("builds in-memory DAOs that reset", async () => {
    const storage = createStorage("memory");
    expect(storage.inMemory).toBe(true);
    await seed(storage, "demo");
    expect(await storage.accounts.get(LOCAL_SYSTEM_ACCOUNT_ID)).toBeDefined();
    storage.reset();
    expect(await storage.accounts.get(LOCAL_SYSTEM_ACCOUNT_ID)).toBeUndefined();
  });

  it("points dynamodb-test at the Test tables and refuses seeds there", async () => {
    const storage = createStorage("dynamodb-test");
    expect(storage.inMemory).toBe(false);
    expect(storage.describe).toContain("Test");
    expect(TEST_TABLES.account).toBe("WriteNow-Account-Test");
    expect(() => {
      storage.reset();
    }).not.toThrow();
    await expect(seed(storage, "demo")).rejects.toThrow("in-memory storage only");
  });
});

describe("seeds", () => {
  it("demo holds the five users and a letter in each share state", async () => {
    const storage = createStorage("memory");
    expect(await seed(storage, "demo")).toEqual({ accounts: 5, letters: 6 });
    expect((await storage.accounts.findByAuthReference("dev-author"))?.id).toBe(
      DEMO_USERS.author.id,
    );
    const shares = (await storage.letters.listByAccount(DEMO_USERS.author.id)).items.map(
      (l) => l.shareType ?? "DRAFT",
    );
    expect(shares.sort()).toEqual(["DRAFT", "QR_CODE", "SECRET_CODE", "URL", "URL"]);
  });

  it("legacy holds malformed legacy shapes, which load", async () => {
    const storage = createStorage("memory");
    expect(await seed(storage, "legacy")).toEqual({ accounts: 3, letters: 4 });
    expect(await storage.letters.get("legacy-public")).toMatchObject({
      notifyReceiver: false,
      authorization: "PUBLIC",
      revision: 0,
    });
    expect((await storage.accounts.get("legacy-1"))?.email).toBe("legacy@writenow.test");
  });

  it("empty clears everything", async () => {
    const storage = createStorage("memory");
    await seed(storage, "demo");
    expect(await seed(storage, "empty")).toEqual({ accounts: 0, letters: 0 });
    expect(await storage.accounts.get(DEMO_USERS.admin.id)).toBeUndefined();
  });
});
