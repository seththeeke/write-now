import { createRecordingScheduler } from "../../../../src/service/scheduler/scheduler";
import { createRecordingPublisher } from "../../../../src/service/events/eventPublisher";
import { S3Client } from "@aws-sdk/client-s3";
import { describe, expect, it, vi } from "vitest";
import { publicLettersFrom } from "../../../../src/controller/web-api/public/handler";
import { createStorage } from "../../../../src/local/storage";
import { ShareLetterRequestSchema } from "../../../../src/models/api/shareLetterRequest";
import { AccountSchema } from "../../../../src/models/account";
import { LetterItemSchema } from "../../../../src/models/letter";
import { createLocalBlobStore, memoryBacking } from "../../../../src/service/blobs/localBlobStore";
import { createS3BlobStore } from "../../../../src/service/blobs/s3BlobStore";
import { createCatalogService } from "../../../../src/service/catalog/catalogService";
import { authorNames } from "../../../../src/service/inbox/authors";
import { createLetterServices } from "../../../../src/service/letterServices";

describe("share request", () => {
  it("needs a recipient for private and sealed letters only", () => {
    const parse = (body: unknown) => ShareLetterRequestSchema.safeParse(body).success;
    expect(parse({ mode: "LINK", visibility: "PUBLIC" })).toBe(true);
    expect(parse({ mode: "QR_CODE", visibility: "PUBLIC" })).toBe(true);
    expect(parse({ mode: "LINK", visibility: "PRIVATE" })).toBe(false);
    expect(parse({ mode: "SECRET_CODE", visibility: "PUBLIC" })).toBe(false);
    expect(parse({ mode: "SECRET_CODE", visibility: "PUBLIC", receiverEmail: "a@b.co" })).toBe(
      true,
    );
  });
});

describe("public letters by stage", () => {
  it("exist only where the stage has a letter table", () => {
    expect(publicLettersFrom({})).toBeUndefined();
    expect(
      publicLettersFrom({
        ACCOUNT_TABLE: "a",
        LETTER_TABLE: "l",
        LIBRARY_TABLE: "lib",
        SCHEDULED_SHARE_TABLE: "s",
        SCHEDULE_TARGET_ARN: "arn:aws:lambda:us-east-1:000000000000:function:f",
        SCHEDULER_ROLE_ARN: "arn:aws:iam::000000000000:role/r",
        SCHEDULE_DLQ_ARN: "arn:aws:sqs:us-east-1:000000000000:q",
        UPLOADS_BUCKET: "u",
        SITE_URL: "https://s",
        AWS_REGION: "us-east-1",
      }),
    ).toBeDefined();
  });
});

describe("blob writes and public reads", () => {
  it("writes objects, reads only public ones locally, and refuses a grant without a token", async () => {
    const store = createLocalBlobStore({ backing: memoryBacking(), baseUrl: () => "http://b" });
    await store.put("public/qr/a.png", Buffer.from("png"), "image/png");
    await store.put("uploads/a/x", Buffer.from("x"), "image/png");
    expect((await store.readPublic("public/qr/a.png"))?.contentType).toBe("image/png");
    expect(await store.readPublic("uploads/a/x")).toBeUndefined();
    expect(await store.accept({ key: "k" }, Buffer.from("x"), "image/png")).toMatchObject({
      status: 403,
    });
    const client = new S3Client({
      region: "us-east-1",
      credentials: { accessKeyId: "a", secretAccessKey: "b" },
    });
    const send = vi.spyOn(client, "send").mockImplementation(() => Promise.resolve({}) as never);
    await createS3BlobStore({ bucket: "b", client }).put(
      "public/qr/a.png",
      Buffer.from("png"),
      "image/png",
    );
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("inbox paging and names", () => {
  it("returns a cursor past 50 letters and names unknown authors plainly", async () => {
    const storage = createStorage("memory");
    for (let index = 0; index < 51; index += 1) {
      await storage.letters.create(
        LetterItemSchema.parse({
          id: `r${String(index)}`,
          accountId: "author",
          createdTimestamp: 1,
          lastModifiedTimestamp: 1,
          receiverEmail: "bob@x.co",
          sentTimestamp: index,
        }),
      );
    }
    const services = createLetterServices({
      storage,
      blobs: createLocalBlobStore({ backing: memoryBacking(), baseUrl: () => "http://b" }),
      catalog: createCatalogService(),
      siteUrl: "https://s",
      events: createRecordingPublisher(),
      scheduler: createRecordingScheduler(),
      now: () => 1,
    });
    const page = await services.inbox.list(
      AccountSchema.parse({ id: "bob", username: "bob", email: "bob@x.co", createdTimestamp: 1 }),
      {
        sub: "s",
        email: "bob@x.co",
        emailVerified: true,
        groups: [],
        tier: "USER",
      },
    );
    expect(page.letters).toHaveLength(50);
    expect(page.cursor).toBeDefined();
    expect((await authorNames(storage.accounts, []))("nobody")).toBe("A WriteNow writer");
  });
});
