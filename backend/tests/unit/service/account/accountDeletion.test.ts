import { describe, expect, it, vi } from "vitest";
import { createInMemoryAccountDao } from "../../../../src/dao/account/inMemoryAccountDao";
import { createInMemoryFolderDao } from "../../../../src/dao/folder/inMemoryFolderDao";
import { createInMemoryLetterDao } from "../../../../src/dao/letter/inMemoryLetterDao";
import { createInMemorySafetyDao } from "../../../../src/dao/safety/inMemorySafetyDao";
import { createInMemoryUploadDao } from "../../../../src/dao/upload/inMemoryUploadDao";
import type { Account } from "../../../../src/models/account";
import type { LetterItem } from "../../../../src/models/letter";
import { createAccountDeletion } from "../../../../src/service/account/accountDeletion";
import { memoryLogger } from "../../../support/events";

const account: Account = {
  id: "a1",
  email: "ada@example.test",
  username: "ada",
  createdTimestamp: 1,
} as Account;
const letter = (id: string, accountId: string): LetterItem =>
  ({
    id,
    accountId,
    title: id,
    authorization: "PRIVATE",
    createdTimestamp: 1,
    lastModifiedTimestamp: 1,
  }) as LetterItem;

async function build() {
  const accounts = createInMemoryAccountDao();
  const letters = createInMemoryLetterDao();
  const uploads = createInMemoryUploadDao();
  const folders = createInMemoryFolderDao();
  const safety = createInMemorySafetyDao();
  await accounts.createWithClaim(account);
  for (let index = 0; index < 60; index += 1)
    await letters.create(letter(`l${String(index)}`, "a1"));
  await letters.create(letter("theirs", "a2"));
  await uploads.create({
    accountId: "a1",
    uploadId: "u1",
    purpose: "LETTER_IMAGE",
    key: "uploads/a1/u1",
    contentType: "image/png",
    size: 1,
    status: "PENDING",
    createdTimestamp: 1,
  } as never);
  await folders.put("a1", { id: "f1", name: "Kept", createdAt: 1 });
  await safety.block("a1", "a2", 1);
  const letterService = { delete: vi.fn((_owner: Account, id: string) => letters.delete(id)) };
  const blobs = { delete: vi.fn(() => Promise.resolve()) };
  const identity = { deleteUser: vi.fn(() => Promise.resolve()) };
  const { log, entries } = memoryLogger();
  const deletion = createAccountDeletion({
    accounts,
    letters,
    letterService,
    uploads,
    blobs,
    folders,
    safety,
    identity,
    log,
  });
  return {
    accounts,
    letters,
    uploads,
    folders,
    safety,
    letterService,
    blobs,
    identity,
    deletion,
    entries,
  };
}

describe("account deletion", () => {
  it("deletes every letter page by page, uploads, folders, blocks, the user and last the account", async () => {
    const t = await build();
    await t.deletion.delete(account);
    expect(t.letterService.delete).toHaveBeenCalledTimes(60);
    expect((await t.letters.listByAccount("a1")).items).toEqual([]);
    expect(await t.letters.get("theirs")).toBeDefined();
    expect(t.blobs.delete).toHaveBeenCalledWith("uploads/a1/u1");
    expect(await t.uploads.listByAccount("a1")).toEqual([]);
    expect(await t.folders.list("a1")).toEqual([]);
    expect(await t.safety.blocks("a1")).toEqual([]);
    expect(t.identity.deleteUser).toHaveBeenCalledWith("ada@example.test");
    expect(await t.accounts.get("a1")).toBeUndefined();
    expect(await t.accounts.findByEmail("ada@example.test")).toBeUndefined();
    expect(JSON.stringify(t.entries())).toContain('"letters":60');
    expect(JSON.stringify(t.entries())).not.toContain("ada@example.test");
  });

  it("deletes an account without an email and lets the email be claimed again", async () => {
    const t = await build();
    const nameless: Account = { ...account };
    delete nameless.email;
    await t.deletion.delete(nameless);
    expect(t.identity.deleteUser).not.toHaveBeenCalled();
    await t.deletion.delete(account);
    await t.accounts.createWithClaim({ ...account, id: "a3" });
    expect((await t.accounts.findByEmail("ada@example.test"))?.id).toBe("a3");
  });
});
