import { describe, expect, it } from "vitest";
import { createProviders } from "../../../src/local/providers";
import { loadSettings } from "../../../src/local/settings";
import { apiEvent, memoryLogger } from "../../support/events";

describe("createProviders", () => {
  const providers = createProviders(loadSettings({ APP_PRESET: "ci" }), memoryLogger().log);

  it("builds the health router for the LOCAL stage", async () => {
    const result = await providers.routers["health"]?.(apiEvent("GET /v1/health"));
    expect(JSON.parse(result?.body ?? "")).toEqual({ status: "OK", stage: "LOCAL" });
  });

  it("reports each capability's chosen implementation", () => {
    expect(providers.status()).toEqual([
      {
        name: "storage",
        implementation: "memory",
        available: true,
        detail: "No provider uses this capability yet.",
      },
      {
        name: "llm",
        implementation: "fake",
        available: true,
        detail: "No provider uses this capability yet.",
      },
      {
        name: "auth",
        implementation: "mock",
        available: true,
        detail: "No provider uses this capability yet.",
      },
      {
        name: "email",
        implementation: "recording",
        available: true,
        detail: "No provider uses this capability yet.",
      },
    ]);
  });

  it("resets without error when nothing holds state", () => {
    expect(() => {
      providers.reset();
    }).not.toThrow();
  });
});
