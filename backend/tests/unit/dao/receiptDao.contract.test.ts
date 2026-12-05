import { describe, expect, it } from "vitest";
import { createDynamoReceiptDao } from "../../../src/dao/receipt/dynamoReceiptDao";
import { createInMemoryReceiptDao } from "../../../src/dao/receipt/inMemoryReceiptDao";
import type { ReceiptDao } from "../../../src/dao/receipt/receiptDao";
import { createFakeDynamo, FAKE_TABLES } from "../../support/fakeDynamo";

const implementations: [string, () => ReceiptDao][] = [
  ["in-memory", () => createInMemoryReceiptDao()],
  [
    "DynamoDB",
    () => {
      const fake = createFakeDynamo(FAKE_TABLES);
      return createDynamoReceiptDao({ client: () => fake, libraryTable: "library" });
    },
  ],
];

describe.each(implementations)("ReceiptDao contract: %s", (_name, build) => {
  it("records each reader's first read, reports the earliest, and forgets them with the letter", async () => {
    const dao = build();
    expect(await dao.firstRead("l1")).toBeUndefined();
    expect(await dao.record("l1", "a", 20)).toBe(true);
    expect(await dao.record("l1", "a", 30)).toBe(false);
    expect(await dao.record("l1", "b", 10)).toBe(true);
    expect(await dao.firstRead("l1")).toBe(10);
    await dao.deleteAll("l1");
    expect(await dao.firstRead("l1")).toBeUndefined();
    expect(await dao.record("l1", "a", 40)).toBe(true);
  });
});

describe("DynamoReceiptDao", () => {
  it("rethrows failures other than an existing receipt", async () => {
    const failing = { send: () => Promise.reject(new Error("throttled")) };
    await expect(
      createDynamoReceiptDao({ client: () => failing as never, libraryTable: "library" }).record(
        "l",
        "a",
        1,
      ),
    ).rejects.toThrow("throttled");
  });

  it("reads a query without items as no reads", async () => {
    const empty = { send: () => Promise.resolve({}) };
    expect(
      await createDynamoReceiptDao({
        client: () => empty as never,
        libraryTable: "library",
      }).firstRead("l"),
    ).toBeUndefined();
  });
});
