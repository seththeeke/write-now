import { describe, expect, it } from "vitest";
import { HealthResponseSchema, StageSchema } from "../../../../src/models/api/health";

describe("health contract", () => {
  it("accepts every stage", () => {
    for (const stage of ["LOCAL", "TEST", "PROD"] as const) {
      expect(HealthResponseSchema.parse({ status: "OK", stage })).toEqual({ status: "OK", stage });
    }
  });

  it("rejects an unknown stage or status", () => {
    expect(StageSchema.safeParse("Test").success).toBe(false);
    expect(HealthResponseSchema.safeParse({ status: "DOWN", stage: "TEST" }).success).toBe(false);
  });
});
