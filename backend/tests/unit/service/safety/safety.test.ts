import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { describe, expect, it } from "vitest";
import {
  createSafetyRouter,
  deployedSafetyRouter,
  handler,
} from "../../../../src/controller/web-api/safety/handler";
import { createStorage } from "../../../../src/local/storage";
import { AccountSchema } from "../../../../src/models/account";
import type { Caller } from "../../../../src/models/caller";
import { LetterItemSchema } from "../../../../src/models/letter";
import { createAccountService } from "../../../../src/service/account/accountService";
import { createRecordingPublisher } from "../../../../src/service/events/eventPublisher";
import { createInMemoryIdentityProvider } from "../../../../src/service/identity/identityProvider";
import { createReportService } from "../../../../src/service/safety/reportService";
import { createSafetyService } from "../../../../src/service/safety/safetyService";
import { memoryLogger } from "../../../support/events";

const author = AccountSchema.parse({
  id: "author",
  username: "ada",
  email: "ada@x.co",
  createdTimestamp: 1,
  firstName: "Ada",
});
const reader = AccountSchema.parse({
  id: "reader",
  username: "bob",
  email: "bob@x.co",
  createdTimestamp: 1,
});
const caller = (email: string): Caller => ({
  sub: email,
  email,
  emailVerified: true,
  groups: [],
  tier: "USER",
});

async function setup() {
  const storage = createStorage("memory");
  await storage.accounts.createWithClaim(author);
  await storage.accounts.createWithClaim(reader);
  const base = { accountId: "author", createdTimestamp: 1, lastModifiedTimestamp: 1 };
  await storage.letters.create(
    LetterItemSchema.parse({
      ...base,
      id: "sent",
      title: "Hi",
      receiverEmail: "bob@x.co",
      sentTimestamp: 2,
    }),
  );
  await storage.letters.create(
    LetterItemSchema.parse({ ...base, id: "public", authorization: "PUBLIC" }),
  );
  await storage.letters.create(LetterItemSchema.parse({ ...base, id: "draft" }));
  const events = createRecordingPublisher();
  let id = 0;
  const safety = createSafetyService({
    safety: storage.safety,
    letters: storage.letters,
    accounts: storage.accounts,
    events,
    now: () => 50,
    newId: () => `id${String((id += 1))}`,
  });
  const identity = createInMemoryIdentityProvider();
  const reports = createReportService({
    safety: storage.safety,
    letters: storage.letters,
    accounts: storage.accounts,
    identity,
    now: () => 60,
  });
  return { storage, events, safety, reports, identity };
}

describe("safety service", () => {
  it("blocks an author by letter or account, lists them by name, and unblocks", async () => {
    const { safety } = await setup();
    await safety.block(reader, caller("bob@x.co"), { letterId: "sent" });
    await safety.block(reader, caller("bob@x.co"), { accountId: "author" });
    expect(await safety.list(reader)).toEqual({
      blocks: [{ accountId: "author", name: "Ada", createdAt: 50 }],
    });
    await expect(
      safety.block(reader, caller("bob@x.co"), { letterId: "draft" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      safety.block(reader, caller("bob@x.co"), { accountId: "ghost" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      safety.block(author, caller("ada@x.co"), { accountId: "author" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await safety.unblock(reader, "author");
    expect((await safety.list(reader)).blocks).toEqual([]);
  });

  it("files a report on a received or public letter and tells support", async () => {
    const { safety, events, storage } = await setup();
    await safety.report(reader, caller("bob@x.co"), {
      letterId: "sent",
      reason: "SPAM",
      details: "Ads",
    });
    await safety.report(author, caller("ada@x.co"), {
      letterId: "public",
      reason: "OTHER",
      details: "",
    });
    expect(await storage.safety.reportedBy("reader")).toEqual(new Set(["sent"]));
    expect(events.published).toEqual([
      expect.objectContaining({
        type: "ReportFiled",
        reportId: "id1",
        letterId: "sent",
        reason: "SPAM",
        details: "Ads",
      }),
      expect.objectContaining({ type: "ReportFiled", letterId: "public" }),
    ]);
    await expect(
      safety.report(reader, caller("bob@x.co"), { letterId: "draft", reason: "SPAM", details: "" }),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("report service", () => {
  it("dismisses, removes the letter, or suspends its author, each report once", async () => {
    const { safety, reports, storage, identity } = await setup();
    for (const letterId of ["sent", "public", "sent"]) {
      await safety.report(reader, caller("bob@x.co"), { letterId, reason: "HATE", details: "" });
    }
    const open = await reports.listOpen();
    expect(open).toHaveLength(3);
    const [first, second, third] = open.map((report) => report.reportId);
    expect(await reports.resolve(String(first), "DISMISSED", "admin")).toMatchObject({
      status: "DISMISSED",
      resolvedBy: "admin",
    });
    expect((await storage.letters.get("sent"))?.moderationStatus).toBeUndefined();
    await reports.resolve(String(second), "LETTER_REMOVED", "admin");
    expect((await storage.letters.get("public"))?.moderationStatus).toBe("REMOVED");
    await reports.resolve(String(third), "ACCOUNT_SUSPENDED", "admin");
    expect(await storage.accounts.get("author")).toMatchObject({
      suspendedAt: 60,
      suspendedBy: "admin",
    });
    expect(identity.disabled).toEqual(new Set(["ada@x.co"]));
    await expect(reports.resolve(String(first), "DISMISSED", "admin")).rejects.toMatchObject({
      code: "ALREADY_RESOLVED",
    });
    await expect(reports.resolve("missing", "DISMISSED", "admin")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect((await identity.status()).available).toBe(true);
  });
});

describe("safety bundle", () => {
  const event = (
    routeKey: string,
    options: { body?: unknown; accountId?: string; headers?: Record<string, string> } = {},
  ) =>
    ({
      routeKey,
      headers: options.headers ?? { "x-dev-caller": "USER:s2:bob@x.co" },
      requestContext: { requestId: "r1" },
      isBase64Encoded: false,
      ...(options.accountId === undefined
        ? {}
        : { pathParameters: { accountId: options.accountId } }),
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    }) as unknown as APIGatewayProxyEventV2;

  it("serves blocks and reports", async () => {
    const { storage, safety } = await setup();
    const log = memoryLogger().log;
    const route = createSafetyRouter({
      accounts: createAccountService({
        accounts: storage.accounts,
        letters: storage.letters,
        now: () => 1,
        systemAccountId: undefined,
        log,
      }),
      safety,
      auth: { allowDevHeader: true },
      log,
    });
    expect((await route(event("POST /v1/blocks", { body: { letterId: "sent" } }))).statusCode).toBe(
      204,
    );
    expect(JSON.parse(String((await route(event("GET /v1/blocks"))).body))).toMatchObject({
      blocks: [{ accountId: "author" }],
    });
    expect(
      (await route(event("DELETE /v1/blocks/{accountId}", { accountId: "author" }))).statusCode,
    ).toBe(204);
    expect(
      (await route(event("POST /v1/reports", { body: { letterId: "sent", reason: "SPAM" } })))
        .statusCode,
    ).toBe(204);
    expect((await route(event("POST /v1/blocks", { body: { nope: 1 } }))).statusCode).toBe(400);
  });

  it("builds the deployed router once from the environment", async () => {
    expect(() => deployedSafetyRouter({})).toThrow("ACCOUNT_TABLE is not set.");
    const env = {
      ACCOUNT_TABLE: "a",
      LETTER_TABLE: "l",
      LIBRARY_TABLE: "lib",
      SCHEDULED_SHARE_TABLE: "s",
      SCHEDULE_TARGET_ARN: "arn:aws:lambda:us-east-1:000000000000:function:f",
      SCHEDULER_ROLE_ARN: "arn:aws:iam::000000000000:role/r",
      SCHEDULE_DLQ_ARN: "arn:aws:sqs:us-east-1:000000000000:q",
      EVENTS_TOPIC_ARN: "arn:aws:sns:us-east-1:000000000000:WriteNow-Events-Test",
      AWS_REGION: "us-east-1",
    };
    expect(deployedSafetyRouter(env)).toBe(deployedSafetyRouter({}));
    expect((await handler(event("GET /v1/blocks", { headers: {} }))).statusCode).toBe(401);
  });
});
