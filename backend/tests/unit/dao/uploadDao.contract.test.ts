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
  it("lists an account's uploads", async () => {
    const dao = build();
    await dao.create(upload);
    await dao.create({ ...upload, accountId: "someone-else" });
    expect((await dao.listByAccount(upload.accountId)).map((item) => item.uploadId)).toEqual([
      upload.uploadId,
    ]);
    expect(await dao.listByAccount("nobody")).toEqual([]);
  });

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
});
