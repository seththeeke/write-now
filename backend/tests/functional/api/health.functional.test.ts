import { describe, expect, inject, it } from "vitest";
import { apiClient } from "../../support/http";
import { healthSuite } from "../../support/suites/healthSuite";

const client = () => apiClient(inject("apiUrl"));

describe("GET /v1/health on the local server", () => {
  healthSuite(client, ["LOCAL"]);
});

describe("local-only routes", () => {
  it("reports the ci preset and its capabilities", async () => {
    const reply = await client().request("GET", "/local/status");
    expect(reply.status).toBe(200);
    expect(reply.body).toMatchObject({
      preset: "ci",
      capabilities: expect.arrayContaining([
        expect.objectContaining({ name: "llm", implementation: "fake" }),
      ]) as unknown,
    });
  });

  it("resets state", async () => {
    const reply = await client().request("POST", "/local/reset");
    expect(reply.status).toBe(204);
  });

  it("answers CORS preflight for the local web origin", async () => {
    const response = await fetch(new URL("/v1/health", inject("apiUrl")), {
      method: "OPTIONS",
      headers: { origin: "http://localhost:5173" },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
  });

  it("returns the API error shape for an unknown route", async () => {
    const reply = await client().request("GET", "/v1/nothing-here");
    expect(reply.status).toBe(404);
    expect(reply.body).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});

describe("GET /stationery/* on the local server", () => {
  it("serves a stationery image from cdk/assets/stationery", async () => {
    const response = await fetch(new URL("/stationery/alphabet/A.png", inject("apiUrl")));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
  });

  it("returns 404 for missing stationery", async () => {
    const reply = await client().request("GET", "/stationery/alphabet/none.png");
    expect(reply.status).toBe(404);
  });
});
