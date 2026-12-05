import { describe, expect, it, vi } from "vitest";
import { createInMemoryUploadDao } from "../../../../src/dao/upload/inMemoryUploadDao";
import type { Account } from "../../../../src/models/account";
import { assemble } from "../../../../src/service/importing/assemble";
import { createImportService } from "../../../../src/service/importing/importService";
import { createFakeOcr, FAKE_OCR_LINES } from "../../../../src/service/ocr/ocr";

const premium = { id: "a1", membershipType: "PREMIUM" } as Account;
const caller = { sub: "s", email: "a@x.co", emailVerified: true, groups: [] } as never;

describe("assemble", () => {
  it("splits paragraphs on gaps over 1.5 line heights, keeps line breaks, and averages confidence", () => {
    const { content, confidence } = assemble(
      [...FAKE_OCR_LINES].reverse().concat({ text: "  ", confidence: 0, top: 0.5, height: 0.04 }),
    );
    expect(content.blocks).toEqual([
      { type: "paragraph", align: "LEFT", runs: [{ text: "Dear Ada," }] },
      {
        type: "paragraph",
        align: "LEFT",
        runs: [{ text: "Thank you for the letter.\nIt made my week." }],
      },
    ]);
    expect(confidence).toBe(91.3);
    expect(assemble([])).toEqual({ content: { version: 1, blocks: [] }, confidence: 0 });
  });
});

async function build(options: { bytes?: Buffer; lines?: typeof FAKE_OCR_LINES } = {}) {
  const uploads = createInMemoryUploadDao();
  await uploads.create({
    accountId: "a1",
    uploadId: "photo",
    purpose: "IMPORT",
    key: "uploads/a1/IMPORT/photo",
    contentType: "image/png",
    size: 1,
    status: "PENDING",
    createdTimestamp: 1,
  });
  await uploads.create({
    accountId: "a1",
    uploadId: "picture",
    purpose: "LETTER_IMAGE",
    key: "k",
    contentType: "image/png",
    size: 1,
    status: "PENDING",
    createdTimestamp: 1,
  });
  const letters = {
    create: vi.fn((_a: Account, _c: unknown, request: unknown) =>
      Promise.resolve({ id: "l1", request } as never),
    ),
  };
  const service = createImportService({
    uploads,
    blobs: { bytes: () => Promise.resolve(options.bytes) },
    ocr: createFakeOcr(options.lines),
    letters,
  });
  return { service, letters };
}

describe("import service", () => {
  it("creates a letter from the photo's text that names the photo", async () => {
    const { service, letters } = await build({ bytes: Buffer.from("png") });
    const result = await service.importPhoto(premium, caller, {
      uploadId: "photo",
      title: "Found",
    });
    expect(result.confidence).toBe(91.3);
    expect(letters.create).toHaveBeenCalledWith(
      premium,
      caller,
      expect.objectContaining({ title: "Found", fontFamily: "La Belle Aurore" }),
      { importUploadId: "photo" },
    );
  });

  it("needs Premium, an import upload, its bytes and some writing", async () => {
    const { service } = await build({ bytes: Buffer.from("png"), lines: [] });
    await expect(
      service.importPhoto({ ...premium, membershipType: "FREE" }, caller, {
        uploadId: "photo",
        title: "",
      }),
    ).rejects.toMatchObject({
      code: "PREMIUM_REQUIRED",
    });
    await expect(
      service.importPhoto(premium, caller, { uploadId: "picture", title: "" }),
    ).rejects.toThrow("Upload the photo first.");
    await expect(
      service.importPhoto(premium, caller, { uploadId: "photo", title: "" }),
    ).rejects.toThrow("any writing");
    const waiting = await build();
    await expect(
      waiting.service.importPhoto(premium, caller, { uploadId: "photo", title: "" }),
    ).rejects.toThrow("finished uploading");
  });
});
