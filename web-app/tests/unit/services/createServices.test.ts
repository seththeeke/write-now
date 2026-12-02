import { afterEach, describe, expect, it, vi } from "vitest";
import { createServices } from "../../../src/services/createServices";
import { jsonResponse } from "../support/render";

const config = { stage: "TEST", apiUrl: "https://api.test.writenow.social" } as const;

describe("createServices", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("builds memory services in memory mode", async () => {
    vi.stubEnv("VITE_DATA_MODE", "memory");
    await expect((await createServices(config)).health.check()).resolves.toEqual({
      status: "OK",
      stage: "LOCAL",
    });
  });

  it("builds live services against the stage API otherwise", async () => {
    vi.stubEnv("VITE_DATA_MODE", "live");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { status: "OK", stage: "TEST" }));
    await (await createServices(config)).health.check();
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://api.test.writenow.social/v1/health",
      expect.anything(),
    );
  });
});
