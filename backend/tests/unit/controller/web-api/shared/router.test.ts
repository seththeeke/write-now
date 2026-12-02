import { describe, expect, it } from "vitest";
import { json } from "../../../../../src/controller/web-api/shared/responses";
import { createRouter } from "../../../../../src/controller/web-api/shared/router";
import { ValidationError } from "../../../../../src/models/errors";
import { apiEvent, memoryLogger } from "../../../../support/events";

const route = { method: "GET", path: "/v1/things", minimumTier: "PUBLIC" } as const;

describe("createRouter", () => {
  it("dispatches by route key and logs the request and response", async () => {
    const { log, entries } = memoryLogger();
    const router = createRouter(
      [{ route, controller: () => Promise.resolve(json(200, { ok: true })) }],
      log,
    );
    const result = await router(apiEvent("GET /v1/things"));
    expect(result.statusCode).toBe(200);
    expect(entries().map((entry) => entry["message"])).toEqual(["request", "response"]);
    expect(entries()[1]).toMatchObject({
      routeKey: "GET /v1/things",
      requestId: "request-1",
      statusCode: 200,
    });
  });

  it("returns 404 in the error shape for an unbound route key", async () => {
    const { log } = memoryLogger();
    const result = await createRouter([], log)(apiEvent("GET /v1/missing"));
    expect(result.statusCode).toBe(404);
    expect(JSON.parse(result.body ?? "")).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("maps a thrown error and logs it", async () => {
    const { log, entries } = memoryLogger();
    const router = createRouter(
      [{ route, controller: () => Promise.reject(new ValidationError("bad input")) }],
      log,
    );
    const result = await router(apiEvent("GET /v1/things"));
    expect(result.statusCode).toBe(400);
    expect(entries().some((entry) => entry["message"] === "request failed")).toBe(true);
  });
});
