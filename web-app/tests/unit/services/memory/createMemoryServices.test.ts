import { describe, expect, it } from "vitest";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import { createMemoryHealthService } from "../../../../src/services/memory/memoryHealthService";

describe("memory services", () => {
  it("answers health from test data with a fresh object each time", async () => {
    const service = createMemoryHealthService();
    const first = await service.check();
    expect(first).toEqual({ status: "OK", stage: "LOCAL" });
    expect(await service.check()).not.toBe(first);
  });

  it("builds every service", async () => {
    await expect(createMemoryServices().health.check()).resolves.toEqual({
      status: "OK",
      stage: "LOCAL",
    });
  });
});
