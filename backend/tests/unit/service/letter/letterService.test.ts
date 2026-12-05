import { createInMemoryRateDao } from "../../../../src/dao/rate/inMemoryRateDao";
import { createRateLimiter } from "../../../../src/service/rate/rateLimiter";
import { describe, expect, it, vi } from "vitest";
import { createInMemoryLetterDao } from "../../../../src/dao/letter/inMemoryLetterDao";
import { createInMemoryReceiptDao } from "../../../../src/dao/receipt/inMemoryReceiptDao";
import { createInMemoryUploadDao } from "../../../../src/dao/upload/inMemoryUploadDao";
import { createRecordingPublisher } from "../../../../src/service/events/eventPublisher";
import { AccountSchema } from "../../../../src/models/account";
import type { LetterContent } from "../../../../src/models/api/letterContent";
import type { Caller } from "../../../../src/models/caller";
import { LetterItemSchema } from "../../../../src/models/letter";
import { createLocalBlobStore, memoryBacking } from "../../../../src/service/blobs/localBlobStore";
import { createCatalogService } from "../../../../src/service/catalog/catalogService";
import { createUploadService } from "../../../../src/service/upload/uploadService";
import {
  createLetterService,
  shareState,
  UNLIMITED_CREDITS,
} from "../../../../src/service/letter/letterService";

const author = AccountSchema.parse({
  id: "author",
  username: "a",
  email: "a@x.co",
  createdTimestamp: 1,
});
const other = AccountSchema.parse({
  id: "other",
  username: "o",
  email: "o@x.co",
  createdTimestamp: 1,
});
const caller = (email: string, verified = true): Caller => ({
  sub: email,
  email,
  emailVerified: verified,
  groups: [],
  tier: "USER",
});
const content = (text: string): LetterContent => ({
  version: 1,
  blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text }] }],
});

function setup() {
  const letters = createInMemoryLetterDao();
  let clock = 100;
  let id = 0;
  const credits = { consume: vi.fn(() => Promise.resolve()) };
  const blobs = createLocalBlobStore({ backing: memoryBacking(), baseUrl: () => "http://b" });
  const uploadDao = createInMemoryUploadDao();
  let uploadId = 0;
  const uploads = createUploadService({
    uploads: uploadDao,
    blobs,
    limiter: createRateLimiter(createInMemoryRateDao(), () => 1_000),
    now: () => 1_000,
    newId: () => `u${String((uploadId += 1))}`,
  });
  const receipts = createInMemoryReceiptDao();
  const events = createRecordingPublisher();
  const service = createLetterService({
    letters,
    catalog: createCatalogService(),
    credits,
    uploads,
    receipts,
    events,
    schedules: { remove: () => Promise.resolve() },
    folders: {
      check: (_account, id) =>
        id === "missing"
          ? Promise.reject(Object.assign(new Error("x"), { code: "VALIDATION_ERROR" }))
          : Promise.resolve(),
    },
    now: () => (clock += 1),
    newId: () => `l${String((id += 1))}`,
  });
  return { service, letters, credits, uploads, uploadDao, blobs, receipts, events };
}

const draft = {
  title: "Hi",
  content: content("Hello there"),
  fontFamily: "Caveat",
  stationeryKey: "alphabet/A.png",
};

describe("LetterService", () => {
  it("creates a draft, spending a credit, with preview and revision 0", async () => {
    const { service, credits, letters } = setup();
    const letter = await service.create(author, caller("a@x.co"), draft);
    expect(credits.consume).toHaveBeenCalledWith(author);
    expect(letter).toMatchObject({
      id: "l1",
      isAuthor: true,
      revision: 0,
      share: { shareType: "DRAFT", locked: false, authorization: "PRIVATE" },
      imageUrls: {},
    });
    expect(await letters.get("l1")).toMatchObject({
      preview: "Hello there",
      authorizationReferenceId: "a@x.co",
      contentVersion: 1,
    });
    expect(UNLIMITED_CREDITS.consume(author)).toBeInstanceOf(Promise);
  });

  it("rejects stationery and fonts outside the catalog", async () => {
    const { service } = setup();
    await expect(
      service.create(author, caller("a@x.co"), { ...draft, stationeryKey: "nope.png" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      service.create(author, caller("a@x.co"), { ...draft, fontFamily: "Comic Sans" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("returns 404 to anyone but the author or the verified recipient of a sent letter (L-1)", async () => {
    const { service, letters } = setup();
    await service.create(author, caller("a@x.co"), draft);
    await expect(service.get(other, caller("o@x.co"), "l1")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      service.update(other, "l1", { expectedRevision: 0, title: "x" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(service.delete(other, "l1")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(service.get(author, caller("a@x.co"), "missing")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await letters.update(
      "l1",
      {
        receiverEmail: "o@x.co",
        sentTimestamp: 5,
        letterCode: "ABCD2345",
        lockStatus: "LOCKED",
        shareType: "SECRET_CODE",
      },
      0,
      6,
    );
    const asRecipient = await service.get(other, caller("o@x.co"), "l1");
    expect(asRecipient).toMatchObject({ isAuthor: false, share: { locked: true } });
    expect(asRecipient.share.letterCode).toBeUndefined();
    expect((await service.get(author, caller("a@x.co"), "l1")).share.letterCode).toBe("ABCD2345");
    await expect(service.get(other, caller("o@x.co", false), "l1")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await letters.update("l1", { moderationStatus: "REMOVED" }, 1, 7);
    await expect(service.get(other, caller("o@x.co"), "l1")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("updates only the fields sent, with revisions, and moves folders (L-3, L-4)", async () => {
    const { service, letters } = setup();
    await service.create(author, caller("a@x.co"), { ...draft, folderId: "f1" });
    expect(await service.update(author, "l1", { expectedRevision: 0, title: "New" })).toMatchObject(
      { revision: 1 },
    );
    expect(await letters.get("l1")).toMatchObject({
      title: "New",
      fontFamily: "Caveat",
      folderId: "f1",
      preview: "Hello there",
    });
    await service.update(author, "l1", {
      expectedRevision: 1,
      content: content("Changed"),
      folderId: null,
    });
    const stored = await letters.get("l1");
    expect(stored).toMatchObject({ preview: "Changed", revision: 2 });
    expect(stored?.folderId).toBeUndefined();
    await service.update(author, "l1", { expectedRevision: 2, folderId: "f2" });
    expect((await letters.get("l1"))?.folderId).toBe("f2");
    await expect(
      service.update(author, "l1", { expectedRevision: 0, title: "Stale" }),
    ).rejects.toMatchObject({ code: "REVISION_CONFLICT", details: { revision: 3 } });
  });

  it("serves a legacy letter from its body and drops the body on its first content save", async () => {
    const { service, letters } = setup();
    await letters.create(
      LetterItemSchema.parse({
        id: "legacy",
        accountId: "author",
        title: "Old",
        body: "One\n\nTwo",
        stationaryId: "https://b/stationary/alphabet/B.png",
        createdTimestamp: 1,
        lastModifiedTimestamp: 2,
      }),
    );
    const letter = await service.get(author, caller("a@x.co"), "legacy");
    expect(letter).toMatchObject({
      fontFamily: "La Belle Aurore",
      stationeryKey: "alphabet/B.png",
      revision: 0,
    });
    expect(letter.content.blocks).toHaveLength(2);
    await service.update(author, "legacy", { expectedRevision: 0, content: letter.content });
    const stored = await letters.get("legacy");
    expect(stored?.body).toBeUndefined();
    expect(stored?.content).toEqual(letter.content);
  });

  it("lists newest first, filtered by folder or unfiled, and deletes", async () => {
    const { service } = setup();
    await service.create(author, caller("a@x.co"), { ...draft, title: "First", folderId: "f1" });
    await service.create(author, caller("a@x.co"), {
      title: "Second",
      content: draft.content,
      fontFamily: "Caveat",
    });
    const all = await service.list(author, {});
    expect(all.letters.map((letter) => letter.title)).toEqual(["Second", "First"]);
    expect(all.letters[1]).toMatchObject({
      folderId: "f1",
      preview: "Hello there",
      stationeryKey: "alphabet/A.png",
    });
    expect((await service.list(author, { folderId: "f1" })).letters.map((l) => l.title)).toEqual([
      "First",
    ]);
    expect((await service.list(author, { folderId: "none" })).letters.map((l) => l.title)).toEqual([
      "Second",
    ]);
    expect((await service.list(author, { cursor: "bad" })).letters).toHaveLength(2);
    await service.delete(author, "l1");
    expect((await service.list(author, {})).letters.map((l) => l.title)).toEqual(["Second"]);
  });

  it("attaches uploaded images, returns read URLs, and deletes them with the letter", async () => {
    const { service, uploads, uploadDao, blobs } = setup();
    const ticket = await uploads.createTicket(author, {
      purpose: "LETTER_IMAGE",
      contentType: "image/png",
      size: 3,
    });
    const withImage = (id: string): LetterContent => ({
      version: 1,
      blocks: [{ type: "image", attachmentId: id, alt: "", size: "FULL" }],
    });
    await expect(
      service.create(author, caller("a@x.co"), { ...draft, content: withImage(ticket.uploadId) }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR", details: { uploadId: "u1" } });
    await blobs.accept(ticket.fields, Buffer.from("png"), "image/png");
    const letter = await service.create(author, caller("a@x.co"), {
      ...draft,
      content: withImage(ticket.uploadId),
    });
    expect(letter.imageUrls["u1"]).toMatch(
      /^http:\/\/b\/local\/blobs\/uploads\/author\/LETTER_IMAGE\/u1\?expires=/,
    );
    expect(await uploadDao.get("author", "u1")).toMatchObject({ status: "READY", letterId: "l2" });
    await service.update(author, "l2", { expectedRevision: 0, content: withImage("u1") });
    await expect(
      service.update(author, "l2", { expectedRevision: 1, content: withImage("nope") }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await service.delete(author, "l2");
    expect(await uploadDao.get("author", "u1")).toBeUndefined();
    expect(await blobs.head("uploads/author/LETTER_IMAGE/u1")).toBeUndefined();
  });

  it("records the recipient's first read once, tells the author once, and shows the author the read (section 2.7)", async () => {
    const { service, letters, events, receipts } = setup();
    await service.create(author, caller("a@x.co"), draft);
    await letters.patch("l1", {
      receiverEmail: "o@x.co",
      sentTimestamp: 5,
      lockStatus: "LOCKED",
      openCount: 3,
    });
    await service.get(other, caller("o@x.co"), "l1");
    expect(events.published).toEqual([]);
    await letters.patch("l1", { lockStatus: "UNLOCKED" });
    const first = await service.get(other, caller("o@x.co"), "l1");
    const second = await service.get(other, caller("o@x.co"), "l1");
    expect(first.readAt).toBeDefined();
    expect(second.readAt).toBe(first.readAt);
    expect(events.published).toEqual([
      expect.objectContaining({
        type: "LetterOpened",
        letterId: "l1",
        authorAccountId: "author",
        title: "Hi",
        readerName: "o",
      }),
    ]);
    expect(await service.get(author, caller("a@x.co"), "l1")).toMatchObject({
      readAt: first.readAt,
      openCount: 3,
    });
    await service.delete(author, "l1");
    expect(await receipts.firstRead("l1")).toBeUndefined();
  });

  it("refuses a folder that is not the author's", async () => {
    const { service } = setup();
    await expect(
      service.create(author, caller("a@x.co"), { ...draft, folderId: "missing" }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    await service.create(author, caller("a@x.co"), draft);
    await expect(
      service.update(author, "l1", { expectedRevision: 0, folderId: "missing" }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("describes legacy share states", () => {
    const base = LetterItemSchema.parse({
      id: "x",
      accountId: "a",
      createdTimestamp: 1,
      lastModifiedTimestamp: 1,
      sentTimestamp: 3,
    });
    expect(shareState(base, true)).toEqual({
      shareType: "URL",
      authorization: "PRIVATE",
      sentTimestamp: 3,
      locked: false,
    });
  });
});
