import { describe, expect, it } from "vitest";
import { ErrorResponseSchema } from "../../../../src/models/api/error";

describe("error contract", () => {
  it("accepts the standard error body", () => {
    const body = { error: { code: "NOT_FOUND", message: "Not found.", details: {} } };
    expect(ErrorResponseSchema.parse(body)).toEqual(body);
  });

  it("rejects codes that are not ALL_CAPS", () => {
    expect(
      ErrorResponseSchema.safeParse({ error: { code: "notFound", message: "", details: {} } })
        .success,
    ).toBe(false);
  });
});
