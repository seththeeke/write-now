import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseBody, pathParameter } from "../../../../../src/controller/web-api/shared/request";
import { apiEvent } from "../../../../support/events";

describe("request helpers", () => {
  it("parse an absent body as an empty object", () => {
    expect(parseBody(apiEvent("PATCH /v1/me"), z.object({ a: z.string().optional() }))).toEqual({});
    expect(parseBody(apiEvent("PATCH /v1/me", { body: "" }), z.object({}))).toEqual({});
  });

  it("read path parameters and treat a missing one as not found", () => {
    expect(
      pathParameter(apiEvent("GET /v1/letters/{id}", { pathParameters: { id: "l1" } }), "id"),
    ).toBe("l1");
    expect(() => pathParameter(apiEvent("GET /v1/letters/{id}"), "id")).toThrow("Not found.");
    expect(() =>
      pathParameter(apiEvent("GET /v1/letters/{id}", { pathParameters: { id: "" } }), "id"),
    ).toThrow("Not found.");
  });
});
