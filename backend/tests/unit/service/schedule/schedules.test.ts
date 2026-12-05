import { SchedulerClient } from "@aws-sdk/client-scheduler";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { describe, expect, it, vi } from "vitest";
import {
  createScheduledShareHandler,
  handler as scheduledHandler,
} from "../../../../src/controller/scheduled/scheduledShare/handler";
import {
  createSchedulesRouter,
  deployedSchedulesRouter,
  handler,
} from "../../../../src/controller/web-api/schedules/handler";
import { createDynamoScheduledShareDao } from "../../../../src/dao/schedule/dynamoScheduledShareDao";
import { createInMemoryScheduledShareDao } from "../../../../src/dao/schedule/inMemoryScheduledShareDao";
import type { ScheduledShareDao } from "../../../../src/dao/schedule/scheduledShareDao";
import { createStorage } from "../../../../src/local/storage";
import { AccountSchema } from "../../../../src/models/account";
import type { Caller } from "../../../../src/models/caller";
import { createAccountService } from "../../../../src/service/account/accountService";
import { createLocalBlobStore, memoryBacking } from "../../../../src/service/blobs/localBlobStore";
import { createCatalogService } from "../../../../src/service/catalog/catalogService";
import { createRecordingPublisher } from "../../../../src/service/events/eventPublisher";
import { createLetterServices } from "../../../../src/service/letterServices";
import {
  createScheduleService,
  scheduleName,
} from "../../../../src/service/schedule/scheduleService";
import { isTimeZone, zonedInstant } from "../../../../src/service/schedule/zonedTime";
import { createEventBridgeScheduler } from "../../../../src/service/scheduler/eventBridgeScheduler";
import {
  createRecordingScheduler,
  NO_SCHEDULER,
} from "../../../../src/service/scheduler/scheduler";
import { createFakeDynamo, FAKE_TABLES } from "../../../support/fakeDynamo";
import { memoryLogger } from "../../../support/events";

const NOW = Date.UTC(2026, 11, 5, 12);
const author = AccountSchema.parse({
  id: "author",
  username: "ada",
  email: "ada@x.co",
  createdTimestamp: 1,
});
const other = AccountSchema.parse({
  id: "other",
  username: "o",
  email: "o@x.co",
  createdTimestamp: 1,
});
const caller = (email: string): Caller => ({
  sub: email,
  email,
  emailVerified: true,
  groups: [],
  tier: "USER",
});
const request = {
  mode: "LINK" as const,
  visibility: "PRIVATE" as const,
  receiverEmail: "Bob@X.co",
  notifyReceiver: true,
  sendAt: "2026-12-06T09:00",
  timeZone: "America/Chicago",
};

async function setup() {
  const storage = createStorage("memory");
  await storage.accounts.createWithClaim(author);
  const scheduler = createRecordingScheduler();
  const services = createLetterServices({
    storage,
    blobs: createLocalBlobStore({ backing: memoryBacking(), baseUrl: () => "http://b" }),
    catalog: createCatalogService(),
    siteUrl: "https://s",
    events: createRecordingPublisher(),
    scheduler,
    now: () => NOW,
  });
  const schedules = createScheduleService({
    scheduled: storage.scheduled,
    letters: storage.letters,
    accounts: storage.accounts,
    shares: services.shares,
    scheduler,
    now: () => NOW,
  });
  const letter = await services.letters.create(author, caller("ada@x.co"), {
    title: "Later",
    fontFamily: "Caveat",
    content: { version: 1, blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }] },
  });
  return { storage, scheduler, services, schedules, id: letter.id };
}

describe("zoned time", () => {
  it("reads a local time in a zone, and knows real zones", () => {
    expect(new Date(zonedInstant("2026-12-24T09:00", "America/Chicago")).toISOString()).toBe(
      "2026-12-24T15:00:00.000Z",
    );
    expect(isTimeZone("Europe/Paris")).toBe(true);
    expect(isTimeZone("Mars/Olympus")).toBe(false);
  });
});

describe("schedule service", () => {
  it("schedules one share per letter in its time zone, lists, and cancels", async () => {
    const { schedules, scheduler, storage, id } = await setup();
    const share = await schedules.schedule(author, id, request);
    expect(share).toEqual({
      letterId: id,
      title: "Later",
      mode: "LINK",
      visibility: "PRIVATE",
      receiverEmail: "bob@x.co",
      sendAt: "2026-12-06T09:00",
      timeZone: "America/Chicago",
    });
    expect(scheduler.schedules.get(scheduleName(id))).toEqual({
      name: scheduleName(id),
      at: "2026-12-06T09:00",
      timeZone: "America/Chicago",
      letterId: id,
    });
    await storage.scheduled.put({
      id: "legacy",
      accountId: "author",
      authorization: "PRIVATE",
      dateField: "12/06/2026",
    });
    expect((await schedules.list(author)).map((item) => item.letterId)).toEqual([id]);
    await expect(schedules.cancel(other, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await schedules.cancel(author, id);
    expect(scheduler.schedules.size).toBe(0);
    expect(await storage.scheduled.get(id)).toBeUndefined();
  });

  it("refuses others' letters, unknown zones and times outside 15 minutes to a year", async () => {
    const { schedules, id } = await setup();
    await expect(schedules.schedule(other, id, request)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      schedules.schedule(author, id, { ...request, timeZone: "Mars/Olympus" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      schedules.schedule(author, id, { ...request, sendAt: "2026-12-05T06:05" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      schedules.schedule(author, id, { ...request, sendAt: "2028-01-01T09:00" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("shares as the author when it runs, skips a cancelled one, and drops one whose letter is gone (L-5)", async () => {
    const { schedules, storage, services, id } = await setup();
    await schedules.run("nothing-scheduled");
    await schedules.schedule(author, id, {
      ...request,
      receiverEmail: undefined,
      visibility: "PUBLIC",
    });
    await schedules.run(id);
    expect(await storage.letters.get(id)).toMatchObject({
      shareType: "URL",
      authorization: "PUBLIC",
    });
    expect(await storage.scheduled.get(id)).toBeUndefined();
    await storage.scheduled.put({
      id: "gone",
      accountId: "author",
      authorization: "PRIVATE",
      mode: "LINK",
    });
    await schedules.run("gone");
    expect(await storage.scheduled.get("gone")).toBeUndefined();
    await schedules.schedule(author, id, request);
    await services.letters.delete(author, id);
    expect(await storage.scheduled.get(id)).toBeUndefined();
  });
});

describe("EventBridge scheduler", () => {
  it("replaces a schedule with a one-time, self-deleting one in its zone, and tolerates a missing one", async () => {
    const client = new SchedulerClient({
      region: "us-east-1",
      credentials: { accessKeyId: "a", secretAccessKey: "b" },
    });
    const missing = Object.assign(new Error("gone"), { name: "ResourceNotFoundException" });
    const send = vi
      .spyOn(client, "send")
      .mockImplementationOnce(() => Promise.reject(missing) as never)
      .mockImplementation(() => Promise.resolve({}) as never);
    const scheduler = createEventBridgeScheduler({
      targetArn: "fn",
      roleArn: "role",
      deadLetterArn: "dlq",
      client,
    });
    await scheduler.schedule({
      name: "WriteNow-Share-l1",
      at: "2026-12-24T09:00",
      timeZone: "America/Chicago",
      letterId: "l1",
    });
    const create = (send.mock.calls[1]?.[0] as unknown as { input: Record<string, unknown> }).input;
    expect(create).toMatchObject({
      Name: "WriteNow-Share-l1",
      ScheduleExpression: "at(2026-12-24T09:00:00)",
      ScheduleExpressionTimezone: "America/Chicago",
      ActionAfterCompletion: "DELETE",
      Target: {
        Arn: "fn",
        RoleArn: "role",
        Input: JSON.stringify({ letterId: "l1" }),
        DeadLetterConfig: { Arn: "dlq" },
      },
    });
    send.mockImplementationOnce(() => Promise.reject(new Error("throttled")) as never);
    await expect(scheduler.cancel("x")).rejects.toThrow("throttled");
    expect((await scheduler.status()).available).toBe(true);
    await expect(
      NO_SCHEDULER.schedule({ name: "n", at: "a", timeZone: "UTC", letterId: "l" }),
    ).rejects.toThrow();
    await expect(NO_SCHEDULER.cancel("n")).rejects.toThrow();
    expect((await NO_SCHEDULER.status()).available).toBe(false);
    expect((await createRecordingScheduler().status()).available).toBe(true);
    expect(
      createEventBridgeScheduler({ targetArn: "fn", roleArn: "r", deadLetterArn: "d" }),
    ).toBeDefined();
  });
});

describe.each([
  ["in-memory", (): ScheduledShareDao => createInMemoryScheduledShareDao()],
  [
    "DynamoDB",
    (): ScheduledShareDao => {
      const fake = createFakeDynamo({
        ...FAKE_TABLES,
        scheduled: { keys: ["id"], indexes: { AccountIdIndex: { partition: "accountId" } } },
      });
      return createDynamoScheduledShareDao({
        client: () => fake,
        scheduledShareTable: "scheduled",
      });
    },
  ],
])("ScheduledShareDao contract: %s", (_name, build) => {
  it("keeps one item per letter, lists an account's, and deletes", async () => {
    const dao = build();
    await dao.put({
      id: "l1",
      accountId: "a",
      authorization: "PRIVATE",
      notifyReceiver: true,
      sendAt: "2026-12-24T09:00",
    });
    await dao.put({ id: "l2", accountId: "b", authorization: "PUBLIC" });
    expect(await dao.get("l1")).toMatchObject({ accountId: "a", notifyReceiver: true });
    expect((await dao.listByAccount("a")).map((item) => item.id)).toEqual(["l1"]);
    await dao.delete("l1");
    expect(await dao.get("l1")).toBeUndefined();
  });
});

describe("DynamoScheduledShareDao", () => {
  it("reads a query without items as none", async () => {
    const empty = createDynamoScheduledShareDao({
      client: () => ({ send: () => Promise.resolve({}) }) as never,
      scheduledShareTable: "s",
    });
    expect(await empty.listByAccount("a")).toEqual([]);
    expect(await empty.get("l")).toBeUndefined();
  });
});

describe("schedules bundle and controller", () => {
  const event = (
    routeKey: string,
    options: {
      body?: unknown;
      path?: Record<string, string>;
      headers?: Record<string, string>;
    } = {},
  ) =>
    ({
      routeKey,
      headers: options.headers ?? { "x-dev-caller": "USER:s1:ada@x.co" },
      requestContext: { requestId: "r1" },
      isBase64Encoded: false,
      ...(options.path === undefined ? {} : { pathParameters: options.path }),
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
    }) as unknown as APIGatewayProxyEventV2;

  it("schedules, lists and cancels through the routes, and runs from a schedule's input", async () => {
    const { storage, schedules, id } = await setup();
    const log = memoryLogger().log;
    const route = createSchedulesRouter({
      accounts: createAccountService({
        accounts: storage.accounts,
        letters: storage.letters,
        now: () => 1,
        systemAccountId: undefined,
        log,
      }),
      schedules,
      auth: { allowDevHeader: true },
      log,
    });
    await storage.accounts.update("author", { authenticationReferenceId: "s1" });
    expect(
      (await route(event("POST /v1/letters/{id}/schedule", { path: { id }, body: request })))
        .statusCode,
    ).toBe(201);
    expect(JSON.parse(String((await route(event("GET /v1/scheduled-shares"))).body))).toMatchObject(
      { shares: [{ letterId: id }] },
    );
    expect(
      (await route(event("DELETE /v1/scheduled-shares/{letterId}", { path: { letterId: id } })))
        .statusCode,
    ).toBe(204);
    const run = createScheduledShareHandler(schedules);
    await run({ letterId: "none" });
    await expect(run({})).rejects.toThrow();
  });

  it("builds the deployed router once from the environment", async () => {
    expect(() => deployedSchedulesRouter({})).toThrow("SCHEDULE_TARGET_ARN is not set.");
    const env = {
      ACCOUNT_TABLE: "a",
      LETTER_TABLE: "l",
      LIBRARY_TABLE: "lib",
      SCHEDULED_SHARE_TABLE: "s",
      UPLOADS_BUCKET: "u",
      SITE_URL: "https://s",
      EVENTS_TOPIC_ARN: "arn:aws:sns:us-east-1:000000000000:t",
      SCHEDULE_TARGET_ARN: "arn:aws:lambda:us-east-1:000000000000:function:f",
      SCHEDULER_ROLE_ARN: "arn:aws:iam::000000000000:role/r",
      SCHEDULE_DLQ_ARN: "arn:aws:sqs:us-east-1:000000000000:q",
      AWS_REGION: "us-east-1",
    };
    expect(deployedSchedulesRouter(env)).toBe(deployedSchedulesRouter({}));
    expect((await handler(event("GET /v1/scheduled-shares", { headers: {} }))).statusCode).toBe(
      401,
    );
    vi.stubEnv("ACCOUNT_TABLE", "");
    await expect(scheduledHandler({ letterId: "l" })).rejects.toThrow(
      "EVENTS_TOPIC_ARN is not set.",
    );
    vi.unstubAllEnvs();
  });
});
