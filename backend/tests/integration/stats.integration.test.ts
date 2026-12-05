import { expect, it } from "vitest";
import { PublicStatsResponseSchema } from "../../src/models/api/publicStats";
import { apiClient, describeRoute } from "../support/http";
import { integrationTarget } from "../support/target";

/* Read-only in every stage; the contact message fills the honeypot, so no email is sent. */
const target = integrationTarget(process.env);
const client = () => apiClient(target.apiUrl);

describeRoute("GET /v1/stats", () => {
  it("answers the running totals, cacheable", async () => {
    const reply = await client().request("GET", "/v1/stats");
    expect(reply.status).toBe(200);
    PublicStatsResponseSchema.parse(reply.body);
    expect(reply.headers.get("cache-control")).toContain("max-age");
  });
});

describeRoute("POST /v1/contact", () => {
  it("accepts and drops a message whose honeypot is filled, and rejects an invalid one", async () => {
    const dropped = await client().request("POST", "/v1/contact", {
      body: {
        name: "Integration",
        email: "itest@example.com",
        message: "Honeypot check",
        website: "itest",
      },
    });
    expect(dropped.status).toBe(204);
    const invalid = await client().request("POST", "/v1/contact", { body: { name: "" } });
    expect(invalid.status).toBe(400);
  });
});
