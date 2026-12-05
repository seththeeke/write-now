import { describe, expect, it } from "vitest";
import { createInMemoryFolderDao } from "../../../../src/dao/folder/inMemoryFolderDao";
import { createInMemoryLetterDao } from "../../../../src/dao/letter/inMemoryLetterDao";
import { AccountSchema } from "../../../../src/models/account";
import { LetterItemSchema } from "../../../../src/models/letter";
import { createFolderService, MAX_FOLDERS } from "../../../../src/service/folder/folderService";

const account = AccountSchema.parse({
  id: "a1",
  username: "a",
  email: "a@x.co",
  createdTimestamp: 1,
});

describe("folder service", () => {
  it("limits folders, sorts them by name, checks ownership and unfiles letters across pages", async () => {
    const folders = createInMemoryFolderDao();
    const letters = createInMemoryLetterDao();
    let id = 0;
    const service = createFolderService({
      folders,
      letters,
      now: () => 1,
      newId: () => `f${String((id += 1))}`,
    });
    const work = await service.create(account, "Work");
    await service.create(account, "Family");
    expect((await service.list(account)).folders.map((folder) => folder.name)).toEqual([
      "Family",
      "Work",
    ]);
    await service.check(account, work.id);
    await expect(service.check(account, "nope")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    await expect(service.rename(account, "nope", "x")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(service.delete(account, "nope")).rejects.toMatchObject({ code: "NOT_FOUND" });
    for (let index = 0; index < 55; index += 1) {
      await letters.create(
        LetterItemSchema.parse({
          id: `l${String(index)}`,
          accountId: "a1",
          createdTimestamp: 1,
          lastModifiedTimestamp: index,
          folderId: work.id,
        }),
      );
    }
    await service.delete(account, work.id);
    expect((await letters.get("l0"))?.folderId).toBeUndefined();
    expect((await letters.get("l54"))?.folderId).toBeUndefined();
    for (let index = 0; index < MAX_FOLDERS - 1; index += 1)
      await service.create(account, `F${String(index)}`);
    await expect(service.create(account, "One too many")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });
});
