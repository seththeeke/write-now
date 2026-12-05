import { createRecordingScheduler } from "../../../../../src/service/scheduler/scheduler";
import { createRecordingPublisher } from "../../../../../src/service/events/eventPublisher";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { describe, expect, it, vi } from "vitest";
import {
  createLettersRouter,
  deployedLettersRouter,
  handler,
} from "../../../../../src/controller/web-api/letters/handler";
import { lettersRoutes } from "../../../../../src/controller/web-api/letters/lettersRoutes";
import { createAccountService } from "../../../../../src/service/account/accountService";
import {
  createLocalBlobStore,
  memoryBacking,
} from "../../../../../src/service/blobs/localBlobStore";
import { createCatalogService } from "../../../../../src/service/catalog/catalogService";
import { createLetterServices } from "../../../../../src/service/letterServices";
import { createStorage } from "../../../../../src/local/storage";
import { memoryLogger } from "../../../../support/events";

const DEV = { "x-dev-caller": "USER:s1:ada@example.com" };

function event(
  routeKey: string,
  options: {
    body?: unknown;
    headers?: Record<string, string>;
    id?: string;
    query?: Record<string, string>;
  } = {},
): APIGatewayProxyEventV2 {
  const { body, headers = DEV, id, query } = options;
  return {
    routeKey,
    headers,
    requestContext: { requestId: "r1" },
    isBase64Encoded: false,
    ...(id === undefined ? {} : { pathParameters: { id } }),
    ...(query === undefined ? {} : { queryStringParameters: query }),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  } as unknown as APIGatewayProxyEventV2;
}

function router() {
  const log = memoryLogger().log;
  const storage = createStorage("memory");
  const accounts = createAccountService({
    accounts: storage.accounts,
    letters: storage.letters,
    now: () => 1,
    systemAccountId: undefined,
    log,
  });
  const services = createLetterServices({
    storage,
    blobs: createLocalBlobStore({ backing: memoryBacking(), baseUrl: () => "http://b" }),
    catalog: createCatalogService(),
    siteUrl: "https://site.test",
    events: createRecordingPublisher(),
    scheduler: createRecordingScheduler(),
    now: () => 2,
  });
  const imports = {
    importPhoto: vi.fn(async (account: never, caller: never) => ({
      letter: await services.letters.create(account, caller, {
        title: "Imported",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }],
        },
      }),
      confidence: 80,
    })),
  };
  return createLettersRouter({
    ...services,
    accounts,
    imports,
    auth: { allowDevHeader: true },
    log,
  });
}

const draft = {
  title: "Hi",
  fontFamily: "Caveat",
  content: {
    version: 1,
    blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Hello" }] }],
  },
};

const body = (reply: { body?: string | undefined }): Record<string, unknown> =>
  JSON.parse(String(reply.body)) as Record<string, unknown>;

describe("letters bundle", () => {
  it("lists the letter routes, with uploads last", () => {
    expect(lettersRoutes.map((route) => `${route.method} ${route.path}`)).toEqual([
      "GET /v1/letters",
      "POST /v1/letters",
      "GET /v1/letters/{id}",
      "PATCH /v1/letters/{id}",
      "DELETE /v1/letters/{id}",
      "POST /v1/uploads",
      "POST /v1/letters/{id}/share",
      "GET /v1/inbox",
      "POST /v1/inbox/unlock",
      "GET /v1/folders",
      "POST /v1/folders",
      "PATCH /v1/folders/{id}",
      "DELETE /v1/folders/{id}",
      "POST /v1/letters/import",
    ]);
  });

  it("imports a photo through the import service and validates the request", async () => {
    const route = router();
    const imported = await route(
      event("POST /v1/letters/import", { body: { uploadId: "u", title: "Imported" } }),
    );
    expect(imported.statusCode).toBe(201);
    expect(body(imported)).toMatchObject({ confidence: 80, letter: { title: "Imported" } });
    expect(
      (await route(event("POST /v1/letters/import", { body: { title: "x" } }))).statusCode,
    ).toBe(400);
  });

  it("creates, lists by folder, reads, saves and deletes a letter", async () => {
    const route = router();
    const folder = String(
      body(await route(event("POST /v1/folders", { body: { name: "F" } })))["id"],
    );
    const created = await route(
      event("POST /v1/letters", { body: { ...draft, folderId: folder } }),
    );
    expect(created.statusCode).toBe(201);
    const id = String(body(created)["id"]);
    const listed = await route(event("GET /v1/letters", { query: { folderId: folder } }));
    expect(body(listed)["letters"]).toHaveLength(1);
    expect(body(await route(event("GET /v1/letters")))["letters"]).toHaveLength(1);
    const paged = await route(event("GET /v1/letters", { query: { cursor: "not-a-cursor" } }));
    expect(paged.statusCode).toBe(200);
    expect((await route(event("GET /v1/letters/{id}", { id }))).statusCode).toBe(200);
    const saved = await route(
      event("PATCH /v1/letters/{id}", { id, body: { expectedRevision: 0, title: "New" } }),
    );
    expect(body(saved)).toMatchObject({ revision: 1 });
    expect((await route(event("DELETE /v1/letters/{id}", { id }))).statusCode).toBe(204);
    expect((await route(event("GET /v1/letters/{id}", { id }))).statusCode).toBe(404);
  });

  it("rejects a bad list query and grants uploads", async () => {
    const route = router();
    const bad = await route(event("GET /v1/letters", { query: { folderId: "" } }));
    expect(body(bad)).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    const ticket = await route(
      event("POST /v1/uploads", {
        body: { purpose: "LETTER_IMAGE", contentType: "image/png", size: 10 },
      }),
    );
    expect(ticket.statusCode).toBe(201);
    expect(body(ticket)).toMatchObject({ url: "http://b/local/blobs" });
  });

  it("shares a sealed letter, lists it in the recipient's inbox, and unlocks it with its code", async () => {
    const route = router();
    const id = String(body(await route(event("POST /v1/letters", { body: draft })))["id"]);
    const bad = await route(
      event("POST /v1/letters/{id}/share", {
        id,
        body: { mode: "SECRET_CODE", visibility: "PRIVATE" },
      }),
    );
    expect(body(bad)).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    const shared = await route(
      event("POST /v1/letters/{id}/share", {
        id,
        body: { mode: "SECRET_CODE", visibility: "PRIVATE", receiverEmail: "Bob@Example.com" },
      }),
    );
    expect(shared.statusCode).toBe(200);
    const code = String(body(shared)["letterCode"]);
    expect(body(shared)).toMatchObject({
      url: `https://site.test/letters/${id}`,
      share: { locked: true },
    });
    const bob = { "x-dev-caller": "USER:s2:bob@example.com" };
    const inbox = await route(event("GET /v1/inbox", { headers: bob }));
    expect(body(inbox)).toMatchObject({ letters: [{ id, locked: true, title: "Hi" }] });
    expect(
      body(await route(event("GET /v1/inbox", { headers: bob, query: { cursor: "" } }))),
    ).toMatchObject({
      error: { code: "VALIDATION_ERROR" },
    });
    const wrong = await route(
      event("POST /v1/inbox/unlock", { headers: bob, body: { letterId: id, code: "NOPE" } }),
    );
    expect(wrong.statusCode).toBe(404);
    const opened = await route(
      event("POST /v1/inbox/unlock", {
        headers: bob,
        body: { letterId: id, code: code.toLowerCase() },
      }),
    );
    expect(body(opened)).toMatchObject({ id, isAuthor: false, share: { locked: false } });
  });

  it("manages folders and moves their letters to unfiled when one is deleted", async () => {
    const route = router();
    const created = await route(event("POST /v1/folders", { body: { name: "Family" } }));
    const id = String(body(created)["id"]);
    expect(body(await route(event("GET /v1/folders")))).toMatchObject({
      folders: [{ id, name: "Family" }],
    });
    expect(
      body(await route(event("PATCH /v1/folders/{id}", { id, body: { name: "Kin" } }))),
    ).toMatchObject({ name: "Kin" });
    await route(event("POST /v1/letters", { body: { ...draft, folderId: id } }));
    expect((await route(event("DELETE /v1/folders/{id}", { id }))).statusCode).toBe(204);
    expect(
      body(await route(event("GET /v1/letters", { query: { folderId: "none" } })))["letters"],
    ).toHaveLength(1);
  });

  it("builds the deployed router from the environment, once", async () => {
    expect(() => deployedLettersRouter({})).toThrow("ACCOUNT_TABLE is not set.");
    const first = deployedLettersRouter({
      ACCOUNT_TABLE: "a",
      LETTER_TABLE: "l",
      LIBRARY_TABLE: "lib",
      SCHEDULED_SHARE_TABLE: "s",
      SCHEDULE_TARGET_ARN: "arn:aws:lambda:us-east-1:000000000000:function:f",
      SCHEDULER_ROLE_ARN: "arn:aws:iam::000000000000:role/r",
      SCHEDULE_DLQ_ARN: "arn:aws:sqs:us-east-1:000000000000:q",
      UPLOADS_BUCKET: "u",
      SITE_URL: "https://site.test",
      EVENTS_TOPIC_ARN: "arn:aws:sns:us-east-1:000000000000:WriteNow-Events-Test",
      AWS_REGION: "us-east-1",
    });
    expect(deployedLettersRouter({})).toBe(first);
    expect((await handler(event("GET /v1/letters", { headers: {} }))).statusCode).toBe(401);
  });
});
