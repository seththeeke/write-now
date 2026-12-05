import { createInMemoryRateDao } from "../../../../src/dao/rate/inMemoryRateDao";
import { createRateLimiter } from "../../../../src/service/rate/rateLimiter";
import { describe, expect, it } from "vitest";
import { createInMemoryUploadDao } from "../../../../src/dao/upload/inMemoryUploadDao";
import { AccountSchema } from "../../../../src/models/account";
import { createLocalBlobStore, memoryBacking } from "../../../../src/service/blobs/localBlobStore";
import {
  createUploadService,
  MAX_IMAGE_BYTES,
  UPLOADS_PER_DAY,
} from "../../../../src/service/upload/uploadService";

const account = (membershipType = "FREE") =>
  AccountSchema.parse({
    id: "a1",
    username: "a",
    email: "a@x.co",
    createdTimestamp: 1,
    membershipType,
  });

function setup() {
  const blobs = createLocalBlobStore({ backing: memoryBacking(), baseUrl: () => "http://local" });
  const dao = createInMemoryUploadDao();
  let id = 0;
  const rates = createInMemoryRateDao();
  const service = createUploadService({
    uploads: dao,
    blobs,
    limiter: createRateLimiter(rates, () => Date.UTC(2026, 11, 5, 12)),
    now: () => Date.UTC(2026, 11, 5, 12),
    newId: () => `u${String((id += 1))}`,
  });
  return { service, dao, blobs, rates };
}

const image = { purpose: "LETTER_IMAGE", contentType: "image/jpeg", size: 1000 } as const;

describe("UploadService", () => {
  it("grants an upload under the account's purpose prefix and records it PENDING", async () => {
    const { service, dao, blobs } = setup();
    const ticket = await service.createTicket(account(), image);
    expect(ticket).toMatchObject({
      uploadId: "u1",
      url: "http://local/local/blobs",
      fields: { key: "uploads/a1/LETTER_IMAGE/u1", "Content-Type": "image/jpeg" },
      expiresAt: Date.UTC(2026, 11, 5, 12) + 600_000,
    });
    expect(await blobs.accept(ticket.fields, Buffer.alloc(1001), "image/jpeg")).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(await dao.get("a1", "u1")).toMatchObject({ status: "PENDING", size: 1000 });
  });

  it("validates type, size and purpose, and requires Premium to import", async () => {
    const { service } = setup();
    await expect(
      service.createTicket(account(), { ...image, contentType: "image/gif" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      service.createTicket(account(), { ...image, size: MAX_IMAGE_BYTES + 1 }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      service.createTicket(account(), { ...image, purpose: "KNOWLEDGE" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      service.createTicket(account(), { ...image, purpose: "IMPORT" }),
    ).rejects.toMatchObject({ code: "PREMIUM_REQUIRED", httpStatus: 402 });
    await expect(
      service.createTicket(account("PREMIUM"), { ...image, purpose: "IMPORT" }),
    ).resolves.toMatchObject({ fields: { key: "uploads/a1/IMPORT/u1" } });
  });

  it(`allows ${String(UPLOADS_PER_DAY)} uploads a day`, async () => {
    const { service, rates } = setup();
    for (let i = 0; i < UPLOADS_PER_DAY - 1; i += 1)
      await rates.consume("UPLOAD", "a1", "2026-12-05T00:00:00.000Z", 1000, 0);
    await service.createTicket(account(), image);
    await expect(service.createTicket(account(), image)).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
  });

  it("attaches only the account's finished image uploads, reads and releases them", async () => {
    const { service, blobs } = setup();
    const ticket = await service.createTicket(account(), image);
    await expect(service.attach("a1", ["u1"], "l1")).rejects.toMatchObject({
      message: "An image has not finished uploading.",
    });
    await expect(service.attach("a2", ["u1"], "l1")).rejects.toMatchObject({
      message: "An image names an upload that does not exist.",
    });
    await blobs.accept(ticket.fields, Buffer.from("jpg"), "image/jpeg");
    await service.attach("a1", ["u1", "u1"], "l1");
    await service.attach("a1", ["u1"], "l2");
    expect(Object.keys(await service.readUrls("a1", ["u1", "missing"]))).toEqual(["u1"]);
    await service.release("a1", ["u1"], "l2");
    expect(await blobs.head(ticket.fields["key"] ?? "")).toBeDefined();
    await service.release("a1", ["u1", "missing"], "l1");
    expect(await blobs.head(ticket.fields["key"] ?? "")).toBeUndefined();
  });
});
