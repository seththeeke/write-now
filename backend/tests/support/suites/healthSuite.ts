import { expect, it } from "vitest";
import { HealthResponseSchema, type Stage } from "../../../src/models/api/health";
import type { ApiClient } from "../http";

/** Assertions for `GET /v1/health`, run locally and against a deployed stage. */
export function healthSuite(client: () => ApiClient, expectedStages: readonly Stage[]): void {
  it("returns OK and the stage without a token", async () => {
    const reply = await client().request("GET", "/v1/health");
    expect(reply.status).toBe(200);
    const body = HealthResponseSchema.parse(reply.body);
    expect(body.status).toBe("OK");
    expect(expectedStages).toContain(body.stage);
  });
}
