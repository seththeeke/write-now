import { SNSClient } from "@aws-sdk/client-sns";
import { SESv2Client } from "@aws-sdk/client-sesv2";
import type { SQSEvent } from "aws-lambda";
import { describe, expect, it, vi } from "vitest";
import {
  createNotificationsHandler,
  deployedNotificationsHandler,
  handler,
} from "../../../../src/controller/queue/notifications/handler";
import { createInMemoryAccountDao } from "../../../../src/dao/account/inMemoryAccountDao";
import { createDynamoNotifyDao } from "../../../../src/dao/notify/dynamoNotifyDao";
import { createInMemoryNotifyDao } from "../../../../src/dao/notify/inMemoryNotifyDao";
import { createInMemorySafetyDao } from "../../../../src/dao/safety/inMemorySafetyDao";
import type { NotifyDao } from "../../../../src/dao/notify/notifyDao";
import { eventsFor } from "../../../../src/local/events";
import { AccountSchema } from "../../../../src/models/account";
import type { DomainEvent, LetterSharedEvent } from "../../../../src/models/events";
import { createRecordingEmailSender } from "../../../../src/service/email/emailSender";
import { createSesEmailSender } from "../../../../src/service/email/sesEmailSender";
import {
  createInProcessPublisher,
  createRecordingPublisher,
  NO_EVENTS,
} from "../../../../src/service/events/eventPublisher";
import { createSnsEventPublisher } from "../../../../src/service/events/snsEventPublisher";
import { escapeHtml } from "../../../../src/service/notifications/email/templates/layout";
import { createNotificationService } from "../../../../src/service/notifications/notificationService";
import { createFakeDynamo, FAKE_TABLES } from "../../../support/fakeDynamo";
import { memoryLogger } from "../../../support/events";

const shared: LetterSharedEvent = {
  type: "LetterShared",
  eventId: "e1",
  occurredAt: 1,
  letterId: "l1",
  authorAccountId: "author",
  title: "For <you>",
  url: "https://site/letters/l1",
  mode: "SECRET_CODE",
  visibility: "PRIVATE",
  receiverEmail: "bob@x.co",
  letterCode: "ABCD2345",
  notifyReceiver: true,
};

async function setup(prefs: Record<string, boolean> = {}) {
  const accounts = createInMemoryAccountDao();
  await accounts.createWithClaim(
    AccountSchema.parse({
      id: "author",
      username: "ada",
      email: "Ada@X.co",
      createdTimestamp: 1,
      firstName: "Ada",
      preferences: prefs,
    }),
  );
  const email = createRecordingEmailSender();
  const notify = createInMemoryNotifyDao();
  const safety = createInMemorySafetyDao();
  const service = createNotificationService({
    accounts,
    notify,
    safety,
    email,
    siteUrl: "https://site",
    now: () => 1_000,
    log: memoryLogger().log,
  });
  return { accounts, email, notify, service, safety };
}

describe("notification service", () => {
  it("confirms a share to its author and tells the recipient, once each however often it is retried (L-2)", async () => {
    const { service, email, notify } = await setup();
    await service.handle(shared);
    await service.handle(shared);
    expect(email.sent.map((sent) => sent.to)).toEqual(["ada@x.co", "bob@x.co"]);
    expect(email.sent[0]).toMatchObject({ subject: 'You sealed "For <you>"' });
    expect(email.sent[0]?.html).toContain("ABCD2345");
    expect(email.sent[0]?.html).toContain("For &lt;you&gt;");
    expect(email.sent[0]?.text).toContain("https://site/account");
    expect(email.sent[1]).toMatchObject({ subject: "Ada wrote you a letter" });
    expect(email.sent[1]?.text).toContain("sealed with a code");
    expect(email.sent[1]?.text).not.toContain("ABCD2345");
    expect(notify.claims()).toEqual(["e1/email#ada@x.co", "e1/email#bob@x.co"]);
  });

  it("follows the author's and the recipient's preferences", async () => {
    const { service, email, accounts } = await setup({ emailOnShareConfirmation: false });
    await accounts.createWithClaim(
      AccountSchema.parse({
        id: "bob",
        username: "bob",
        email: "bob@x.co",
        createdTimestamp: 1,
        preferences: { emailOnReceived: false },
      }),
    );
    await service.handle(shared);
    expect(email.sent).toEqual([]);
    await service.handle({ ...shared, eventId: "e2", notifyReceiver: false });
    await service.handle({ ...shared, eventId: "e3", receiverEmail: undefined });
    expect(email.sent).toEqual([]);
  });

  it("tells a recipient nothing when they blocked the author", async () => {
    const { service, email, accounts, safety } = await setup();
    await accounts.createWithClaim(
      AccountSchema.parse({ id: "bob", username: "bob", email: "bob@x.co", createdTimestamp: 1 }),
    );
    await safety.block("bob", "author", 1);
    await service.handle(shared);
    expect(email.sent.map((sent) => sent.to)).toEqual(["ada@x.co"]);
  });

  it("renders link and QR confirmations", async () => {
    const { service, email } = await setup();
    await service.handle({
      ...shared,
      eventId: "q",
      mode: "QR_CODE",
      qrUrl: "https://site/media/qr/q.png",
      letterCode: undefined,
      notifyReceiver: false,
    });
    await service.handle({
      ...shared,
      eventId: "p",
      mode: "LINK",
      visibility: "PUBLIC",
      receiverEmail: undefined,
      letterCode: undefined,
      notifyReceiver: false,
      title: "",
    });
    await service.handle({
      ...shared,
      eventId: "r",
      mode: "LINK",
      letterCode: undefined,
      notifyReceiver: false,
    });
    await service.handle({
      ...shared,
      eventId: "s",
      mode: "QR_CODE",
      letterCode: undefined,
      notifyReceiver: false,
    });
    await service.handle({
      ...shared,
      eventId: "t",
      mode: "SECRET_CODE",
      letterCode: undefined,
      notifyReceiver: false,
    });
    expect(email.sent.map((sent) => sent.subject)).toEqual([
      'Your QR code for "For <you>"',
      "You shared your letter",
      'You shared "For <you>"',
      'Your QR code for "For <you>"',
      'You sealed "For <you>"',
    ]);
    expect(email.sent[0]?.html).toContain('<img src="https://site/media/qr/q.png"');
    expect(email.sent[1]?.text).toContain("can read it");
  });

  it("tells authors of opens, support of reports and migrated users of the move", async () => {
    const { service, email } = await setup();
    const events: DomainEvent[] = [
      {
        type: "LetterOpened",
        eventId: "o",
        occurredAt: 1,
        letterId: "l1",
        authorAccountId: "author",
        title: "Hi",
        readerName: "Bob",
      },
      {
        type: "LetterOpened",
        eventId: "o2",
        occurredAt: 1,
        letterId: "l1",
        authorAccountId: "nobody",
        title: "Hi",
        readerName: "Bob",
      },
      {
        type: "ReportFiled",
        eventId: "rep",
        occurredAt: 1,
        reportId: "r1",
        letterId: "l1",
        reason: "SPAM",
        details: "Ads",
      },
      {
        type: "ReportFiled",
        eventId: "rep2",
        occurredAt: 1,
        reportId: "r2",
        letterId: "l1",
        reason: "OTHER",
        details: "",
      },
      { type: "AccountMigrated", eventId: "m", occurredAt: 1, accountId: "a", email: "Old@X.co" },
    ];
    for (const event of events) await service.handle(event);
    expect(email.sent.map((sent) => [sent.to, sent.subject])).toEqual([
      ["ada@x.co", 'Bob opened "Hi"'],
      ["support@writenow.social", "New report: SPAM"],
      ["support@writenow.social", "New report: OTHER"],
      ["old@x.co", "WriteNow has a new home"],
    ]);
    const quiet = await setup({ emailOnOpened: false });
    await quiet.service.handle(events[0] as DomainEvent);
    expect(quiet.email.sent).toEqual([]);
  });

  it("gives back a claim whose send failed, so the retry sends it", async () => {
    const { service, email, notify } = await setup();
    const send = vi.spyOn(email, "send").mockRejectedValueOnce(new Error("SES down"));
    await expect(service.handle({ ...shared, notifyReceiver: false })).rejects.toThrow("SES down");
    expect(notify.claims()).toEqual([]);
    await service.handle({ ...shared, notifyReceiver: false });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("escapes HTML", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });
});

describe("notifications controller", () => {
  const record = (messageId: string, body: string) =>
    ({ messageId, body }) as SQSEvent["Records"][number];

  it("handles each message and returns only the failures", async () => {
    const handle = vi.fn((event: DomainEvent) =>
      event.eventId === "bad" ? Promise.reject(new Error("no")) : Promise.resolve(),
    );
    const run = createNotificationsHandler({ handle }, memoryLogger().log);
    const result = await run({
      Records: [
        record("1", JSON.stringify(shared)),
        record("2", JSON.stringify({ ...shared, eventId: "bad" })),
        record("3", "{nope"),
        record("4", JSON.stringify({ type: "Unknown" })),
      ],
    });
    expect(result.batchItemFailures).toEqual([
      { itemIdentifier: "2" },
      { itemIdentifier: "3" },
      { itemIdentifier: "4" },
    ]);
    expect(handle).toHaveBeenCalledTimes(2);
  });

  it("builds the deployed handler once from the environment", async () => {
    expect(() => deployedNotificationsHandler({})).toThrow("ACCOUNT_TABLE is not set.");
    const env = {
      ACCOUNT_TABLE: "a",
      LETTER_TABLE: "l",
      LIBRARY_TABLE: "lib",
      SCHEDULED_SHARE_TABLE: "s",
      SCHEDULE_TARGET_ARN: "arn:aws:lambda:us-east-1:000000000000:function:f",
      SCHEDULER_ROLE_ARN: "arn:aws:iam::000000000000:role/r",
      SCHEDULE_DLQ_ARN: "arn:aws:sqs:us-east-1:000000000000:q",
      SITE_URL: "https://s",
      AWS_REGION: "us-east-1",
    };
    expect(deployedNotificationsHandler(env)).toBe(deployedNotificationsHandler({}));
    expect(await handler({ Records: [] })).toEqual({ batchItemFailures: [] });
  });
});

describe("publishers and senders", () => {
  it("publishes to SNS with the event type, records, dispatches in process and refuses where none belong", async () => {
    const client = new SNSClient({
      region: "us-east-1",
      credentials: { accessKeyId: "a", secretAccessKey: "b" },
    });
    const send = vi.spyOn(client, "send").mockImplementation(() => Promise.resolve({}) as never);
    const sns = createSnsEventPublisher("arn:topic", client);
    await sns.publish(shared);
    const input = (
      send.mock.calls[0]?.[0] as { input: { Message: string; MessageAttributes: unknown } }
    ).input;
    expect(JSON.parse(input.Message)).toEqual(shared);
    expect(input.MessageAttributes).toEqual({
      type: { DataType: "String", StringValue: "LetterShared" },
    });
    expect((await sns.status()).detail).toContain("arn:topic");
    const recording = createRecordingPublisher();
    await recording.publish(shared);
    expect(recording.published).toEqual([shared]);
    expect((await recording.status()).available).toBe(true);
    const seen: string[] = [];
    const failures: string[] = [];
    const inprocess = createInProcessPublisher(
      (event) => {
        seen.push(event.eventId);
        return event.eventId === "fail" ? Promise.reject(new Error("x")) : Promise.resolve();
      },
      (event) => failures.push(event.eventId),
    );
    await inprocess.publish({ ...shared, eventId: "fail" });
    await inprocess.publish(shared);
    await inprocess.settled();
    expect(seen).toEqual(["fail", "e1"]);
    expect(failures).toEqual(["fail"]);
    expect((await inprocess.status()).available).toBe(true);
    await expect(NO_EVENTS.publish(shared)).rejects.toThrow("publishes no events");
    expect((await NO_EVENTS.status()).available).toBe(false);
  });

  it("sends through SES v2 from the domain and records emails", async () => {
    const client = new SESv2Client({
      region: "us-east-1",
      credentials: { accessKeyId: "a", secretAccessKey: "b" },
    });
    const send = vi.spyOn(client, "send").mockImplementation(() => Promise.resolve({}) as never);
    const ses = createSesEmailSender(client);
    await ses.send({ to: "a@x.co", subject: "S", html: "<p>H</p>", text: "T" });
    expect((send.mock.calls[0]?.[0] as { input: unknown }).input).toMatchObject({
      FromEmailAddress: "noreply@writenow.social",
      ReplyToAddresses: ["support@writenow.social"],
      Destination: { ToAddresses: ["a@x.co"] },
    });
    expect((await ses.status()).detail).toContain("noreply@writenow.social");
    const recording = createRecordingEmailSender();
    await recording.send({ to: "a@x.co", subject: "S", html: "", text: "" });
    expect((await recording.status()).available).toBe(true);
    recording.reset();
    expect(recording.sent).toEqual([]);
  });

  it("picks the local events capability by setting", async () => {
    const handle = vi.fn(() => Promise.reject(new Error("SES down")));
    const { log, entries } = memoryLogger();
    for (const choice of ["inprocess", "sns", "recording"] as const) {
      const events = eventsFor(choice, handle, log);
      expect(events.describe.length).toBeGreaterThan(0);
      await events.settled();
    }
    const inprocess = eventsFor("inprocess", handle, log);
    await inprocess.publisher.publish(shared);
    await inprocess.settled();
    expect(entries().some((entry) => entry["message"] === "notification failed")).toBe(true);
  });
});

describe.each([
  ["in-memory", (): NotifyDao => createInMemoryNotifyDao()],
  [
    "DynamoDB",
    (): NotifyDao => {
      const fake = createFakeDynamo(FAKE_TABLES);
      return createDynamoNotifyDao({ client: () => fake, libraryTable: "library", now: () => 5 });
    },
  ],
])("NotifyDao contract: %s", (_name, build) => {
  it("claims a send once, and forgets a released claim", async () => {
    const dao = build();
    expect(await dao.claim("e1", "email", "a@x.co", 100)).toBe(true);
    expect(await dao.claim("e1", "email", "a@x.co", 100)).toBe(false);
    expect(await dao.claim("e1", "email", "b@x.co", 100)).toBe(true);
    await dao.release("e1", "email", "a@x.co");
    expect(await dao.claim("e1", "email", "a@x.co", 100)).toBe(true);
  });
});

describe("DynamoNotifyDao", () => {
  it("writes the marker with its expiry and rethrows other failures", async () => {
    const fake = createFakeDynamo(FAKE_TABLES);
    await createDynamoNotifyDao({
      client: () => fake,
      libraryTable: "library",
      now: () => 5,
    }).claim("e9", "email", "a@x.co", 99);
    expect(fake.items("library")).toContainEqual({
      PK: "NOTIFY#e9",
      SK: "email#a@x.co",
      sentAt: 5,
      ttl: 99,
    });
    const failing = { send: () => Promise.reject(new Error("throttled")) };
    await expect(
      createDynamoNotifyDao({ client: () => failing as never, libraryTable: "library" }).claim(
        "e",
        "email",
        "t",
        1,
      ),
    ).rejects.toThrow("throttled");
  });
});
