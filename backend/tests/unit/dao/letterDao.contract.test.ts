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
  it("lists letters sent to an email, newest first, by page, with the inbox fields", async () => {
    const dao = build();
    for (const [id, sent] of [
      ["s1", 10],
      ["s2", 30],
      ["s3", 20],
    ] as const) {
      await dao.create(
        letter(id, "author", 1, {
          receiverEmail: "r@x.co",
          sentTimestamp: sent,
          content: {
            version: 1,
            blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Secret" }] }],
          },
        }),
      );
    }
    await dao.create(letter("draft", "author", 1, { receiverEmail: "r@x.co" }));
    const first = await dao.listByReceiver("r@x.co", { limit: 2 });
    expect(first.items.map((item) => item.id)).toEqual(["s2", "s3"]);
    expect(first.items[0]?.content).toBeUndefined();
    expect(first.items[0]?.accountId).toBe("author");
    const second = await dao.listByReceiver("r@x.co", {
      limit: 2,
      ...(first.cursor === undefined ? {} : { cursor: first.cursor }),
    });
    expect(second.items.map((item) => item.id)).toEqual(["s1"]);
    expect(second.cursor).toBeUndefined();
    expect((await dao.listByReceiver("other@x.co")).items).toEqual([]);
  });

  it("patches with only removals, as unfiling a letter does", async () => {
    const dao = build();
    await dao.create(letter("r1", "a1", 1, { folderId: "f1" }));
    expect(await dao.patch("r1", { folderId: undefined })).toBe(true);
    expect((await dao.get("r1"))?.folderId).toBeUndefined();
  });

  it("patches share state without a revision, under an optional expectation", async () => {
    const dao = build();
    await dao.create(letter("p1", "a1", 5, { lockStatus: "LOCKED", letterCode: "ABC" }));
    expect(await dao.patch("p1", { shareType: "URL", letterCode: undefined })).toBe(true);
    expect(await dao.get("p1")).toMatchObject({
      shareType: "URL",
      revision: 0,
      lastModifiedTimestamp: 5,
    });
    expect((await dao.get("p1"))?.letterCode).toBeUndefined();
    expect(
      await dao.patch(
        "p1",
        { lockStatus: "UNLOCKED" },
        { attribute: "lockStatus", equals: "LOCKED" },
      ),
    ).toBe(true);
    expect(
      await dao.patch(
        "p1",
        { lockStatus: "UNLOCKED" },
        { attribute: "lockStatus", equals: "LOCKED" },
      ),
    ).toBe(false);
    expect(
      await dao.patch(
        "p1",
        { openCount: 1 },
        { attribute: "openCount", equals: 0, orAbsent: true },
      ),
    ).toBe(true);
    expect(
      await dao.patch(
        "p1",
        { openCount: 1 },
        { attribute: "openCount", equals: 0, orAbsent: true },
      ),
    ).toBe(false);
    expect(await dao.patch("missing", { shareType: "URL" })).toBe(false);
  });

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
