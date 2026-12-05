import { createRecordingScheduler } from "../../../../src/service/scheduler/scheduler";
import { createRecordingPublisher } from "../../../../src/service/events/eventPublisher";
import { describe, expect, it, vi } from "vitest";
import { createStorage } from "../../../../src/local/storage";
import { AccountSchema } from "../../../../src/models/account";
import type { Caller } from "../../../../src/models/caller";
import { LetterItemSchema } from "../../../../src/models/letter";
import { createLocalBlobStore, memoryBacking } from "../../../../src/service/blobs/localBlobStore";
import { createCatalogService } from "../../../../src/service/catalog/catalogService";
import { authorNameOf } from "../../../../src/service/inbox/authors";
import { createLetterServices } from "../../../../src/service/letterServices";
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  codesMatch,
  newLetterCode,
} from "../../../../src/service/share/codes";
import { qrPng } from "../../../../src/service/share/qrCode";
import { letterUrl, SHARES_PER_DAY } from "../../../../src/service/share/shareService";

const author = AccountSchema.parse({
  id: "author",
  username: "ada",
  email: "a@x.co",
  createdTimestamp: 1,
  firstName: "Ada",
});
const reader = AccountSchema.parse({
  id: "reader",
  username: "bob",
  email: "bob@x.co",
  createdTimestamp: 1,
});
const caller = (email: string, verified = true): Caller => ({
  sub: email,
  email,
  emailVerified: verified,
  groups: [],
  tier: "USER",
});
const content = (text: string) => ({
  version: 1 as const,
  blocks: [{ type: "paragraph" as const, align: "LEFT" as const, runs: [{ text }] }],
});

async function setup() {
  const storage = createStorage("memory");
  await storage.accounts.createWithClaim(author);
  await storage.accounts.createWithClaim(reader);
  const blobs = createLocalBlobStore({ backing: memoryBacking(), baseUrl: () => "http://b" });
  const services = createLetterServices({
    storage,
    blobs,
    catalog: createCatalogService(),
    siteUrl: "https://site.test",
    events: createRecordingPublisher(),
    scheduler: createRecordingScheduler(),
    now: () => 1_000,
  });
  const letter = await services.letters.create(author, caller("a@x.co"), {
    title: "Hi",
    content: content("Hello Bob"),
    fontFamily: "Caveat",
  });
  return { storage, blobs, services, id: letter.id };
}

describe("sharing", () => {
  it("shares by link, publicly or privately, with the legacy paths and share types", async () => {
    const { services, storage, id } = await setup();
    const publicLink = await services.shares.share(author, id, {
      mode: "LINK",
      visibility: "PUBLIC",
      notifyReceiver: false,
    });
    expect(publicLink).toMatchObject({
      url: `https://site.test/view/${id}`,
      share: { shareType: "URL", authorization: "PUBLIC" },
    });
    expect(publicLink.previousRecipient).toBeUndefined();
    const privateLink = await services.shares.share(author, id, {
      mode: "LINK",
      visibility: "PRIVATE",
      receiverEmail: " Bob@X.co ",
      notifyReceiver: true,
    });
    expect(privateLink.url).toBe(`https://site.test/letters/${id}`);
    expect(await storage.letters.get(id)).toMatchObject({
      receiverEmail: "bob@x.co",
      authorization: "PRIVATE",
      sentTimestamp: 1_000,
      notifyReceiver: true,
      revision: 0,
    });
    const again = await services.shares.share(author, id, {
      mode: "LINK",
      visibility: "PRIVATE",
      receiverEmail: "carol@x.co",
      notifyReceiver: false,
    });
    expect(again.previousRecipient).toBe("bob@x.co");
  });

  it("seals with a code and replaces it with a QR share, whose image it stores", async () => {
    const { services, storage, blobs, id } = await setup();
    const sealed = await services.shares.share(author, id, {
      mode: "SECRET_CODE",
      visibility: "PRIVATE",
      receiverEmail: "bob@x.co",
      notifyReceiver: false,
    });
    expect(sealed.letterCode).toMatch(new RegExp(`^[${CODE_ALPHABET}]{${String(CODE_LENGTH)}}$`));
    expect(await storage.letters.get(id)).toMatchObject({
      shareType: "SECRET_KEY",
      lockStatus: "LOCKED",
    });
    const qr = await services.shares.share(author, id, {
      mode: "QR_CODE",
      visibility: "PUBLIC",
      notifyReceiver: false,
    });
    expect(qr.qrUrl).toMatch(/^https:\/\/site\.test\/media\/qr\/.+\.png$/);
    const stored = await storage.letters.get(id);
    expect(stored).toMatchObject({ shareType: "QR_CODE" });
    expect(stored?.letterCode).toBeUndefined();
    expect(stored?.lockStatus).toBeUndefined();
    const image = await blobs.readPublic(`public/qr/${String(qr.qrUrl?.split("/").pop())}`);
    expect(image?.contentType).toBe("image/png");
  });

  it("answers 404 to anyone but the author, and limits shares per day", async () => {
    const { services, storage, id } = await setup();
    await expect(
      services.shares.share(reader, id, {
        mode: "LINK",
        visibility: "PUBLIC",
        notifyReceiver: false,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      services.shares.share(author, "missing", {
        mode: "LINK",
        visibility: "PUBLIC",
        notifyReceiver: false,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    vi.spyOn(storage.letters, "patch").mockResolvedValueOnce(false);
    await expect(
      services.shares.share(author, id, {
        mode: "LINK",
        visibility: "PUBLIC",
        notifyReceiver: false,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    for (let index = 0; index < SHARES_PER_DAY - 1; index += 1) {
      await services.shares.share(author, id, {
        mode: "LINK",
        visibility: "PUBLIC",
        notifyReceiver: false,
      });
    }
    await expect(
      services.shares.share(author, id, {
        mode: "LINK",
        visibility: "PUBLIC",
        notifyReceiver: false,
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });
});

describe("inbox and unlock", () => {
  it("lists received letters with their authors, sealed ones without a preview, and hides removed ones", async () => {
    const { services, storage, id } = await setup();
    await services.shares.share(author, id, {
      mode: "SECRET_CODE",
      visibility: "PRIVATE",
      receiverEmail: "bob@x.co",
      notifyReceiver: false,
    });
    await storage.letters.create(
      LetterItemSchema.parse({
        id: "removed",
        accountId: "author",
        createdTimestamp: 1,
        lastModifiedTimestamp: 1,
        receiverEmail: "bob@x.co",
        sentTimestamp: 5,
        moderationStatus: "REMOVED",
      }),
    );
    await storage.letters.create(
      LetterItemSchema.parse({
        id: "legacy",
        accountId: "gone",
        title: "Old",
        body: "Plain",
        stationaryId: "https://b/stationary/alphabet/C.png",
        createdTimestamp: 1,
        lastModifiedTimestamp: 1,
        receiverEmail: "bob@x.co",
        sentTimestamp: 2,
      }),
    );
    const inbox = await services.inbox.list(reader, caller("Bob@x.co"));
    expect(inbox.letters).toEqual([
      {
        id,
        title: "Hi",
        authorAccountId: "author",
        authorName: "Ada",
        fontFamily: "Caveat",
        sentTimestamp: 1_000,
        locked: true,
      },
      {
        id: "legacy",
        title: "Old",
        authorAccountId: "gone",
        authorName: "A WriteNow writer",
        preview: "Plain",
        fontFamily: "La Belle Aurore",
        stationeryKey: "alphabet/C.png",
        sentTimestamp: 2,
        locked: false,
      },
    ]);
    expect((await services.inbox.list(reader, caller("bob@x.co", false))).letters).toEqual([]);
    expect(
      (await services.inbox.list(reader, caller("bob@x.co"), "not-a-cursor")).letters,
    ).toHaveLength(2);
  });

  it("leaves out letters from blocked authors and letters the reader reported", async () => {
    const { services, storage, id } = await setup();
    await services.shares.share(author, id, {
      mode: "LINK",
      visibility: "PRIVATE",
      receiverEmail: "bob@x.co",
      notifyReceiver: false,
    });
    expect((await services.inbox.list(reader, caller("bob@x.co"))).letters).toHaveLength(1);
    await storage.safety.block("reader", "author", 1);
    expect((await services.inbox.list(reader, caller("bob@x.co"))).letters).toEqual([]);
    await storage.safety.unblock("reader", "author");
    await storage.safety.fileReport({
      reportId: "r1",
      letterId: id,
      reporterAccountId: "reader",
      authorAccountId: "author",
      reason: "SPAM",
      details: "",
      status: "OPEN",
      createdAt: 1,
    });
    expect((await services.inbox.list(reader, caller("bob@x.co"))).letters).toEqual([]);
  });

  it("shows a sealed letter's title only, unlocks it with the code, and limits tries", async () => {
    const { services, id } = await setup();
    const sealed = await services.shares.share(author, id, {
      mode: "SECRET_CODE",
      visibility: "PRIVATE",
      receiverEmail: "bob@x.co",
      notifyReceiver: false,
    });
    const before = await services.letters.get(reader, caller("bob@x.co"), id);
    expect(before).toMatchObject({ title: "Hi", share: { locked: true } });
    expect(before.content.blocks).toEqual([{ type: "paragraph", align: "LEFT", runs: [] }]);
    await expect(
      services.inbox.unlock(reader, caller("carol@x.co"), {
        letterId: id,
        code: String(sealed.letterCode),
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      services.inbox.unlock(reader, caller("bob@x.co"), { letterId: "missing", code: "X" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    const opened = await services.inbox.unlock(reader, caller("bob@x.co"), {
      letterId: id,
      code: ` ${String(sealed.letterCode).toLowerCase()} `,
    });
    expect(opened.content.blocks[0]).toMatchObject({ runs: [{ text: "Hello Bob" }] });
    expect(
      await services.inbox.unlock(reader, caller("bob@x.co"), {
        letterId: id,
        code: String(sealed.letterCode),
      }),
    ).toMatchObject({ share: { locked: false } });
    for (let index = 0; index < 6; index += 1) {
      await expect(
        services.inbox.unlock(reader, caller("bob@x.co"), { letterId: id, code: "WRONG" }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    await expect(
      services.inbox.unlock(reader, caller("bob@x.co"), {
        letterId: id,
        code: String(sealed.letterCode),
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });
});

describe("public letters", () => {
  it("serves a public letter with its author and images and counts each open", async () => {
    const { services, storage, id } = await setup();
    await expect(services.publicLetters.get(id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await services.shares.share(author, id, {
      mode: "LINK",
      visibility: "PUBLIC",
      notifyReceiver: false,
    });
    expect(await services.publicLetters.get(id)).toMatchObject({
      id,
      title: "Hi",
      authorName: "Ada",
      fontFamily: "Caveat",
      sentTimestamp: 1_000,
      imageUrls: {},
    });
    await services.publicLetters.get(id);
    expect((await storage.letters.get(id))?.openCount).toBe(2);
    await storage.letters.patch(id, { moderationStatus: "REMOVED" });
    await expect(services.publicLetters.get(id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await storage.letters.create(
      LetterItemSchema.parse({
        id: "old-public",
        accountId: "author",
        authorization: "PUBLIC",
        body: "Hi",
        stationaryId: "https://b/stationary/alphabet/A.png",
        createdTimestamp: 1,
        lastModifiedTimestamp: 1,
      }),
    );
    expect(await services.publicLetters.get("old-public")).toMatchObject({
      stationeryKey: "alphabet/A.png",
      fontFamily: "La Belle Aurore",
    });
  });
});

describe("share helpers", () => {
  it("makes codes from the alphabet, matches them loosely, names authors, builds URLs and QR images", async () => {
    expect(newLetterCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
    expect(codesMatch("AbCdE", " abcde ")).toBe(true);
    expect(codesMatch(undefined, "x")).toBe(false);
    expect(
      authorNameOf(
        AccountSchema.parse({
          id: "x",
          username: "",
          email: "e",
          createdTimestamp: 1,
          firstName: "A",
          lastName: "B",
        }),
      ),
    ).toBe("A B");
    expect(
      authorNameOf(
        AccountSchema.parse({ id: "x", username: "ana", email: "e", createdTimestamp: 1 }),
      ),
    ).toBe("ana");
    expect(letterUrl("https://s", "a b", "PUBLIC")).toBe("https://s/view/a%20b");
    const png = await qrPng("https://s/view/1");
    expect(png.subarray(1, 4).toString()).toBe("PNG");
  });
});
