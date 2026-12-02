import { describe, expect, it } from "vitest";
import {
  errorResponse,
  json,
  noContent,
} from "../../../../../src/controller/web-api/shared/responses";
import { NotFoundError, TransientError, ValidationError } from "../../../../../src/models/errors";

describe("responses", () => {
  it("serializes JSON with no-store caching", () => {
    expect(json(201, { id: "a" })).toEqual({
      statusCode: 201,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
      body: '{"id":"a"}',
    });
  });

  it("returns 204 with no body", () => {
    expect(noContent()).toEqual({ statusCode: 204, headers: { "cache-control": "no-store" } });
  });

  it("maps a 4xx app error to its code, message and details", () => {
    const result = errorResponse(new ValidationError("Title is too long.", { field: "title" }));
    expect(result.statusCode).toBe(400);
    expect(JSON.parse(result.body ?? "")).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Title is too long.",
        details: { field: "title" },
      },
    });
    expect(errorResponse(new NotFoundError()).statusCode).toBe(404);
  });

  it("hides the message of a 5xx app error", () => {
    const result = errorResponse(new TransientError("DynamoDB throttled at arn:aws:..."));
    expect(result.statusCode).toBe(503);
    expect(JSON.parse(result.body ?? "")).toEqual({
      error: {
        code: "UNAVAILABLE",
        message: "Something went wrong. Please try again.",
        details: {},
      },
    });
  });

  it("maps anything else to a generic 500", () => {
    const result = errorResponse(new Error("stack trace here"));
    expect(result.statusCode).toBe(500);
    expect(result.body).not.toContain("stack trace");
    expect(JSON.parse(result.body ?? "")).toMatchObject({ error: { code: "INTERNAL" } });
  });
});
