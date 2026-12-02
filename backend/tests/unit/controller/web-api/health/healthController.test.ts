import { describe, expect, it } from "vitest";
import { createHealthController } from "../../../../../src/controller/web-api/health/healthController";
import { apiEvent } from "../../../../support/events";

describe("health controller", () => {
  it("returns the service's status as JSON", async () => {
    const controller = createHealthController({ check: () => ({ status: "OK", stage: "TEST" }) });
    const result = await controller(apiEvent("GET /v1/health"));
    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body ?? "")).toEqual({ status: "OK", stage: "TEST" });
  });
});
