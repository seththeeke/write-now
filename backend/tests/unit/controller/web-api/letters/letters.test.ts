import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { describe, expect, it } from "vitest";
import {
  createLettersRouter,
  deployedLettersRouter,
  handler,
} from "../../../../../src/controller/web-api/letters/handler";
import { lettersRoutes } from "../../../../../src/controller/web-api/letters/lettersRoutes";
import { createInMemoryAccountDao } from "../../../../../src/dao/account/inMemoryAccountDao";
import { createInMemoryLetterDao } from "../../../../../src/dao/letter/inMemoryLetterDao";
import { createInMemoryUploadDao } from "../../../../../src/dao/upload/inMemoryUploadDao";
import { createAccountService } from "../../../../../src/service/account/accountService";
import {
  createLocalBlobStore,
  memoryBacking,
} from "../../../../../src/service/blobs/localBlobStore";
import { createCatalogService } from "../../../../../src/service/catalog/catalogService";
import {
  createLetterService,
  UNLIMITED_CREDITS,
} from "../../../../../src/service/letter/letterService";
import { createUploadService } from "../../../../../src/service/upload/uploadService";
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
  const letterDao = createInMemoryLetterDao();
  const accounts = createAccountService({
    accounts: createInMemoryAccountDao(),
    letters: letterDao,
    now: () => 1,
    systemAccountId: undefined,
    log,
  });
  const uploads = createUploadService({
    uploads: createInMemoryUploadDao(),
    blobs: createLocalBlobStore({ backing: memoryBacking(), baseUrl: () => "http://b" }),
    now: () => 1,
  });
  const letters = createLetterService({
    letters: letterDao,
    catalog: createCatalogService(),
    credits: UNLIMITED_CREDITS,
    uploads,
    now: () => 2,
  });
  return createLettersRouter({ accounts, letters, uploads, auth: { allowDevHeader: true }, log });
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
    ]);
  });

  it("creates, lists by folder, reads, saves and deletes a letter", async () => {
    const route = router();
    const created = await route(event("POST /v1/letters", { body: { ...draft, folderId: "f1" } }));
    expect(created.statusCode).toBe(201);
    const id = String(body(created)["id"]);
    const listed = await route(event("GET /v1/letters", { query: { folderId: "f1" } }));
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

  it("builds the deployed router from the environment, once", async () => {
    expect(() => deployedLettersRouter({})).toThrow("ACCOUNT_TABLE is not set.");
    const first = deployedLettersRouter({
      ACCOUNT_TABLE: "a",
      LETTER_TABLE: "l",
      LIBRARY_TABLE: "lib",
      UPLOADS_BUCKET: "u",
      AWS_REGION: "us-east-1",
    });
    expect(deployedLettersRouter({})).toBe(first);
    expect((await handler(event("GET /v1/letters", { headers: {} }))).statusCode).toBe(401);
  });
});
