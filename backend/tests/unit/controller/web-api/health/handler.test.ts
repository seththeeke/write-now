import { afterEach, describe, expect, it, vi } from "vitest";
import { createHealthRouter } from "../../../../../src/controller/web-api/health/handler";
import { healthRoutes } from "../../../../../src/controller/web-api/health/healthRoutes";
import { apiEvent, memoryLogger } from "../../../../support/events";

describe("health bundle", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("lists GET /v1/health as its only, public route", () => {
    expect(healthRoutes).toEqual([{ method: "GET", path: "/v1/health", minimumTier: "PUBLIC" }]);
  });

  it("routes GET /v1/health to the controller", async () => {
    const router = createHealthRouter({
      health: { check: () => ({ status: "OK", stage: "LOCAL" }) },
      log: memoryLogger().log,
    });
    const result = await router(apiEvent("GET /v1/health"));
    expect(JSON.parse(result.body ?? "")).toEqual({ status: "OK", stage: "LOCAL" });
  });

  it("builds the deployed router once from STAGE", async () => {
    vi.stubEnv("STAGE", "PROD");
    const { handler } = await import("../../../../../src/controller/web-api/health/handler");
    const first = await handler(apiEvent("GET /v1/health"));
    vi.stubEnv("STAGE", "TEST");
    const second = await handler(apiEvent("GET /v1/health"));
    expect(JSON.parse(first.body ?? "")).toEqual({ status: "OK", stage: "PROD" });
    expect(JSON.parse(second.body ?? "")).toEqual({ status: "OK", stage: "PROD" });
  });

  it("fails on an invalid STAGE", async () => {
    vi.stubEnv("STAGE", "Staging");
    const { handler } = await import("../../../../../src/controller/web-api/health/handler");
    await expect(handler(apiEvent("GET /v1/health"))).rejects.toThrow();
  });
});
