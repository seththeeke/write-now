import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ApiError, getJson } from "../../../../src/services/live/http";
import { jsonResponse } from "../../support/render";

const Schema = z.object({ ok: z.boolean() });

describe("getJson", () => {
  it("GETs the URL and parses the body", async () => {
    const fetchFn = vi.fn(() => Promise.resolve(jsonResponse(200, { ok: true })));
    await expect(getJson("https://api.example", "/v1/x", Schema, fetchFn)).resolves.toEqual({
      ok: true,
    });
    expect(fetchFn).toHaveBeenCalledWith("https://api.example/v1/x", {
      method: "GET",
      headers: { accept: "application/json" },
    });
  });

  it("rejects a body that does not match the schema", async () => {
    const fetchFn = () => Promise.resolve(jsonResponse(200, { ok: "yes" }));
    await expect(getJson("https://api.example", "/v1/x", Schema, fetchFn)).rejects.toThrow();
  });

  it("raises ApiError with the API error code and message", async () => {
    const fetchFn = () =>
      Promise.resolve(
        jsonResponse(404, { error: { code: "NOT_FOUND", message: "Not found.", details: {} } }),
      );
    const error = await getJson("https://api.example", "/v1/x", Schema, fetchFn).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 404,
      code: "NOT_FOUND",
      message: "Not found.",
      name: "ApiError",
    });
  });

  it("raises a generic ApiError for a body that is not JSON or has no error", async () => {
    const notJson = () => Promise.resolve(new Response("gateway timeout", { status: 504 }));
    await expect(getJson("https://api.example", "/v1/x", Schema, notJson)).rejects.toMatchObject({
      status: 504,
      code: "HTTP_ERROR",
      message: "Request failed with 504.",
    });
    const noError = () => Promise.resolve(jsonResponse(500, { error: { code: 5 } }));
    await expect(getJson("https://api.example", "/v1/x", Schema, noError)).rejects.toMatchObject({
      code: "HTTP_ERROR",
    });
  });

  it("uses the browser fetch by default", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { ok: false }));
    await expect(getJson("https://api.example", "/v1/x", Schema)).resolves.toEqual({ ok: false });
    fetchSpy.mockRestore();
  });
});
