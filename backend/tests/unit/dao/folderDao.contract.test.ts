import { describe, expect, it } from "vitest";
import { createDynamoFolderDao } from "../../../src/dao/folder/dynamoFolderDao";
import type { FolderDao } from "../../../src/dao/folder/folderDao";
import { createInMemoryFolderDao } from "../../../src/dao/folder/inMemoryFolderDao";
import { createFakeDynamo, FAKE_TABLES } from "../../support/fakeDynamo";

const implementations: [string, () => FolderDao][] = [
  ["in-memory", () => createInMemoryFolderDao()],
  [
    "DynamoDB",
    () => {
      const fake = createFakeDynamo(FAKE_TABLES);
      return createDynamoFolderDao({ client: () => fake, libraryTable: "library" });
    },
  ],
];

describe.each(implementations)("FolderDao contract: %s", (_name, build) => {
  it("keeps each account's folders apart, renames by putting, and deletes", async () => {
    const dao = build();
    await dao.put("a1", { id: "f1", name: "Family", createdAt: 1 });
    await dao.put("a1", { id: "f2", name: "Work", createdAt: 2 });
    await dao.put("a2", { id: "f3", name: "Other", createdAt: 3 });
    expect((await dao.list("a1")).map((folder) => folder.id).sort()).toEqual(["f1", "f2"]);
    await dao.put("a1", { id: "f1", name: "Kin", createdAt: 1 });
    expect(await dao.get("a1", "f1")).toEqual({ id: "f1", name: "Kin", createdAt: 1 });
    expect(await dao.get("a2", "f1")).toBeUndefined();
    await dao.delete("a1", "f1");
    expect((await dao.list("a1")).map((folder) => folder.id)).toEqual(["f2"]);
  });
});

describe("DynamoFolderDao", () => {
  it("reads a query without items as no folders", async () => {
    const empty = createDynamoFolderDao({
      client: () => ({ send: () => Promise.resolve({}) }) as never,
      libraryTable: "library",
    });
    expect(await empty.list("a")).toEqual([]);
  });
});
