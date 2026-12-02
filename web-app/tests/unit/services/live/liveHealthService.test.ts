import { afterEach, describe, expect, it, vi } from "vitest";
import { createLiveHealthService } from "../../../../src/services/live/liveHealthService";
import { jsonResponse } from "../../support/render";

describe("live health service", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calls GET /v1/health on the stage API", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse(200, { status: "OK", stage: "TEST" }));
    await expect(
      createLiveHealthService("https://api.test.writenow.social").check(),
    ).resolves.toEqual({
      status: "OK",
      stage: "TEST",
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://api.test.writenow.social/v1/health",
      expect.anything(),
    );
  });
});
