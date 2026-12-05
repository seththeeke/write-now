import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { afterEach, describe, expect, it, vi } from "vitest";
import { accountsRoutes } from "../../../../../src/controller/web-api/accounts/accountsRoutes";
import {
  createAccountsRouter,
  deployedAccountsRouter,
  handler,
} from "../../../../../src/controller/web-api/accounts/handler";
import { createInMemoryAccountDao } from "../../../../../src/dao/account/inMemoryAccountDao";
import { createInMemoryLetterDao } from "../../../../../src/dao/letter/inMemoryLetterDao";
import { createAccountService } from "../../../../../src/service/account/accountService";
import { memoryLogger } from "../../../../support/events";

function event(
  routeKey: string,
  body?: unknown,
  headers: Record<string, string> = { "x-dev-caller": "USER:s1:ada@example.com" },
): APIGatewayProxyEventV2 {
  return {
    routeKey,
    headers,
    requestContext: { requestId: "r1" },
    isBase64Encoded: false,
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  } as unknown as APIGatewayProxyEventV2;
}

function router() {
  const log = memoryLogger().log;
  const accounts = createAccountService({
    accounts: createInMemoryAccountDao(),
    letters: createInMemoryLetterDao(),
    now: () => 1,
    systemAccountId: undefined,
    log,
  });
  const deletion = { delete: vi.fn(() => Promise.resolve()) };
  return createAccountsRouter({ accounts, deletion, auth: { allowDevHeader: true }, log });
}

describe("accounts bundle", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lists GET, PATCH and DELETE /v1/me for signed-in users", () => {
    expect(accountsRoutes).toEqual([
      { method: "GET", path: "/v1/me", minimumTier: "USER" },
      { method: "PATCH", path: "/v1/me", minimumTier: "USER" },
      { method: "DELETE", path: "/v1/me", minimumTier: "USER" },
    ]);
  });

  it("provisions on GET and updates on PATCH", async () => {
    const route = router();
    const me = await route(event("GET /v1/me"));
    expect(me.statusCode).toBe(200);
    expect(JSON.parse(String(me.body))).toMatchObject({ email: "ada@example.com", tier: "FREE" });
    const patched = await route(event("PATCH /v1/me", { firstName: "Ada", emailOnOpened: false }));
    expect(JSON.parse(String(patched.body))).toMatchObject({
      firstName: "Ada",
      preferences: { emailOnOpened: false },
    });
  });

  it("rejects bad bodies and unsigned callers", async () => {
    const route = router();
    const bad = await route(event("PATCH /v1/me", { firstName: "", color: "red" }));
    expect(bad.statusCode).toBe(400);
    expect(JSON.parse(String(bad.body))).toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        details: { fields: expect.arrayContaining(["firstName", "body"]) as unknown },
      },
    });
    expect((await route(event("PATCH /v1/me", "{not json"))).statusCode).toBe(400);
    expect((await route(event("GET /v1/me", undefined, {}))).statusCode).toBe(401);
    const encoded = {
      ...event("PATCH /v1/me"),
      body: Buffer.from(JSON.stringify({ lastName: "L" })).toString("base64"),
      isBase64Encoded: true,
    };
    expect(JSON.parse(String((await route(encoded)).body))).toMatchObject({ lastName: "L" });
  });

  it("builds the deployed router from the environment, once, and needs the table names", async () => {
    expect(() => deployedAccountsRouter({})).toThrow("ACCOUNT_TABLE is not set.");
    const env = {
      ACCOUNT_TABLE: "a",
      LETTER_TABLE: "l",
      LIBRARY_TABLE: "lib",
      SCHEDULED_SHARE_TABLE: "s",
      SCHEDULE_TARGET_ARN: "arn:aws:lambda:us-east-1:000000000000:function:f",
      SCHEDULER_ROLE_ARN: "arn:aws:iam::000000000000:role/r",
      SCHEDULE_DLQ_ARN: "arn:aws:sqs:us-east-1:000000000000:q",
      UPLOADS_BUCKET: "b",
      SITE_URL: "https://test.example",
      USER_POOL_ID: "us-east-1_test",
      AWS_REGION: "us-east-1",
    };
    const first = deployedAccountsRouter(env);
    expect(deployedAccountsRouter({})).toBe(first);
    const reply = await handler(event("GET /v1/me", undefined, {}));
    expect(reply.statusCode).toBe(401);
  });

  it("deletes the caller's account once confirmed", async () => {
    const log = memoryLogger().log;
    const accounts = createAccountService({
      accounts: createInMemoryAccountDao(),
      letters: createInMemoryLetterDao(),
      now: () => 1,
      systemAccountId: undefined,
      log,
    });
    const deletion = { delete: vi.fn(() => Promise.resolve()) };
    const route = createAccountsRouter({ accounts, deletion, auth: { allowDevHeader: true }, log });
    const unconfirmed = await route(event("DELETE /v1/me", { confirm: "yes" }));
    expect(unconfirmed.statusCode).toBe(400);
    expect(deletion.delete).not.toHaveBeenCalled();
    const deleted = await route(event("DELETE /v1/me", { confirm: "DELETE" }));
    expect(deleted.statusCode).toBe(204);
    expect(deletion.delete).toHaveBeenCalledTimes(1);
  });
});
