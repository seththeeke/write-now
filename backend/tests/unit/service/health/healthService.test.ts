import { describe, expect, it } from "vitest";
import { createHealthService } from "../../../../src/service/health/healthService";

describe("health service", () => {
  it("reports OK for its stage", () => {
    expect(createHealthService({ stage: "TEST" }).check()).toEqual({ status: "OK", stage: "TEST" });
  });
});
