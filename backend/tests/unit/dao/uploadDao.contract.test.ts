import { describe, expect, it } from "vitest";
import { createDynamoUploadDao } from "../../../src/dao/upload/dynamoUploadDao";
import { createInMemoryUploadDao } from "../../../src/dao/upload/inMemoryUploadDao";
import type { UploadDao } from "../../../src/dao/upload/uploadDao";
import type { UploadItem } from "../../../src/models/upload";
import { createFakeDynamo, FAKE_TABLES } from "../../support/fakeDynamo";

const upload: UploadItem = {
  accountId: "a1",
  uploadId: "u1",
  purpose: "LETTER_IMAGE",
  key: "uploads/a1/LETTER_IMAGE/u1",
  contentType: "image/png",
  size: 10,
  status: "PENDING",
  createdTimestamp: 1,
};

const implementations: [string, () => UploadDao][] = [
  ["in-memory", () => createInMemoryUploadDao()],
  [
    "DynamoDB",
    () => {
      const fake = createFakeDynamo(FAKE_TABLES);
      return createDynamoUploadDao({ client: () => fake, libraryTable: "library" });
    },
  ],
];

describe.each(implementations)("UploadDao contract: %s", (_name, build) => {
  it("creates, gets, marks ready for the first letter only, and deletes", async () => {
    const dao = build();
    await dao.create(upload);
    expect(await dao.get("a1", "u1")).toEqual(upload);
    expect(await dao.get("a2", "u1")).toBeUndefined();
    await dao.markReady("a1", "u1", "l1");
    await dao.markReady("a1", "u1", "l2");
    expect(await dao.get("a1", "u1")).toMatchObject({ status: "READY", letterId: "l1" });
    await dao.markReady("a1", "missing", "l1");
    expect(await dao.get("a1", "missing")).toBeUndefined();
    await dao.delete("a1", "u1");
    expect(await dao.get("a1", "u1")).toBeUndefined();
  });

  it("reserves uploads per account and day up to the limit", async () => {
    const dao = build();
    expect(await dao.reserve("a1", "2026-12-05", 2)).toBe(true);
    expect(await dao.reserve("a1", "2026-12-05", 2)).toBe(true);
    expect(await dao.reserve("a1", "2026-12-05", 2)).toBe(false);
    expect(await dao.reserve("a1", "2026-12-06", 2)).toBe(true);
    expect(await dao.reserve("a2", "2026-12-05", 2)).toBe(true);
  });
});

describe("DynamoUploadDao", () => {
  it("retries the day counter when another request wins, and gives up after five tries", async () => {
    const fake = createFakeDynamo(FAKE_TABLES);
    let updates = 0;
    const losing = {
      send: (command: { constructor: { name: string } }) => {
        if (command.constructor.name === "UpdateCommand") {
          updates += 1;
          const error = new Error("lost");
          error.name = "ConditionalCheckFailedException";
          return Promise.reject(error);
        }
        return fake.send(command as never);
      },
    };
    const dao = createDynamoUploadDao({ client: () => losing as never, libraryTable: "library" });
    expect(await dao.reserve("a1", "2026-12-05", 100)).toBe(false);
    expect(updates).toBe(5);
    const failing = {
      send: (command: { constructor: { name: string } }) =>
        command.constructor.name === "UpdateCommand"
          ? Promise.reject(new Error("throttled"))
          : fake.send(command as never),
    };
    await expect(
      createDynamoUploadDao({ client: () => failing as never, libraryTable: "library" }).reserve(
        "a1",
        "2026-12-05",
        100,
      ),
    ).rejects.toThrow("throttled");
  });
});
