import { describe, expect, it } from "vitest";
import { createDynamoLetterDao } from "../../../src/dao/letter/dynamoLetterDao";
import { createInMemoryLetterDao } from "../../../src/dao/letter/inMemoryLetterDao";
import type { LetterDao } from "../../../src/dao/letter/letterDao";
import { LetterItemSchema, type LetterItem } from "../../../src/models/letter";
import { createFakeDynamo, FAKE_TABLES } from "../../support/fakeDynamo";

const letter = (
  id: string,
  accountId: string,
  modified: number,
  extra: Record<string, unknown> = {},
): LetterItem =>
  LetterItemSchema.parse({
    id,
    accountId,
    title: id,
    createdTimestamp: 1,
    lastModifiedTimestamp: modified,
    ...extra,
  });

const implementations: [string, () => LetterDao][] = [
  ["in-memory", () => createInMemoryLetterDao()],
  [
    "DynamoDB",
    () => {
      const fake = createFakeDynamo(FAKE_TABLES);
      return createDynamoLetterDao({ client: () => fake, letterTable: "letters" });
    },
  ],
];

describe.each(implementations)("LetterDao contract: %s", (_name, build) => {
  it("creates, gets, refuses a duplicate id, and deletes", async () => {
    const dao = build();
    await dao.create(letter("l1", "a1", 10, { body: "Hi" }));
    expect(await dao.get("l1")).toMatchObject({ id: "l1", body: "Hi", revision: 0 });
    await expect(dao.create(letter("l1", "a1", 10))).rejects.toMatchObject({ code: "CONFLICT" });
    await dao.delete("l1");
    expect(await dao.get("l1")).toBeUndefined();
  });

  it("lists an account's letters newest first, by page, without content", async () => {
    const dao = build();
    for (const [id, at] of [
      ["l1", 10],
      ["l2", 30],
      ["l3", 20],
    ] as const) {
      await dao.create(
        letter(id, "a1", at, {
          content: {
            version: 1,
            blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }],
          },
        }),
      );
    }
    await dao.create(letter("other", "a2", 99));
    const first = await dao.listByAccount("a1", { limit: 2 });
    expect(first.items.map((item) => item.id)).toEqual(["l2", "l3"]);
    expect(first.items[0]?.content).toBeUndefined();
    const second = await dao.listByAccount("a1", {
      limit: 2,
      ...(first.cursor === undefined ? {} : { cursor: first.cursor }),
    });
    expect(second.items.map((item) => item.id)).toEqual(["l1"]);
    expect(second.cursor).toBeUndefined();
    expect((await dao.listByAccount("a1")).items).toHaveLength(3);
  });

  it("updates with revisions, leaves unnamed attributes, removes undefined ones (L-3, L-4)", async () => {
    const dao = build();
    await dao.create(letter("l1", "a1", 10, { body: "legacy", receiverEmail: "b@example.com" }));
    expect(await dao.update("l1", { title: "New", body: undefined }, 0, 50)).toEqual({
      revision: 1,
      lastModifiedTimestamp: 50,
    });
    const stored = await dao.get("l1");
    expect(stored).toMatchObject({
      title: "New",
      revision: 1,
      lastModifiedTimestamp: 50,
      receiverEmail: "b@example.com",
    });
    expect(stored?.body).toBeUndefined();
    await expect(dao.update("l1", { title: "Stale" }, 0, 60)).rejects.toMatchObject({
      code: "REVISION_CONFLICT",
      details: { revision: 1 },
    });
    expect(await dao.update("l1", { title: "Next" }, 1, 70)).toEqual({
      revision: 2,
      lastModifiedTimestamp: 70,
    });
    await expect(dao.update("missing", { title: "x" }, 0, 1)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
