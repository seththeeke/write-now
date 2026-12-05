import { randomUUID } from "node:crypto";
import { describe, expect, inject, it } from "vitest";
import { apiClient } from "../../support/http";
import { meSuite } from "../../support/suites/meSuite";

const client = () => apiClient(inject("apiUrl"));

describe("/v1/me on the local server", () => {
  meSuite(() => {
    const id = randomUUID();
    const email = `user-${id}@writenow.test`;
    return Promise.resolve({
      client: client(),
      headers: { "x-dev-caller": `USER:${id}:${email}` },
      email,
    });
  });

  it("links a legacy account by email on first sign-in", async () => {
    await client().request("POST", "/local/seed", { body: { set: "legacy" } });
    const reply = await client().request("GET", "/v1/me", {
      headers: { "x-dev-caller": "USER:new-cognito-sub:legacy@writenow.test" },
    });
    expect(reply.body).toMatchObject({ id: "legacy-1", email: "legacy@writenow.test" });
    await client().request("POST", "/local/seed", { body: { set: "empty" } });
  });
});
