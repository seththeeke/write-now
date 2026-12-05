import { randomUUID } from "node:crypto";
import { describe, expect, inject, it } from "vitest";
import { apiClient } from "../../support/http";
import { lettersSuite } from "../../support/suites/lettersSuite";

const client = () => apiClient(inject("apiUrl"));
const newUser = () => {
  const id = randomUUID();
  const email = `writer-${id}@writenow.test`;
  return Promise.resolve({
    client: client(),
    headers: { "x-dev-caller": `USER:${id}:${email}` },
    email,
  });
};

describe("/v1/letters on the local server", () => {
  lettersSuite(newUser);

  it("serves legacy letters with content derived from their body", async () => {
    await client().request("POST", "/local/seed", { body: { set: "legacy" } });
    const headers = { "x-dev-caller": "USER:legacy-sub-1:legacy@writenow.test" };
    const letter = await client().request("GET", "/v1/letters/legacy-draft", { headers });
    expect(letter.body).toMatchObject({
      fontFamily: "Snell Roundhand, cursive",
      stationeryKey: "alphabet/A.png",
      revision: 0,
    });
    expect((letter.body as { content: { blocks: unknown[] } }).content.blocks).toHaveLength(3);
    const recipient = await client().request("GET", "/v1/letters/legacy-sealed", {
      headers: { "x-dev-caller": "USER:legacy-sub-2:legacy2@writenow.test" },
    });
    expect(recipient.body).toMatchObject({ isAuthor: false, share: { locked: true } });
    await client().request("POST", "/local/seed", { body: { set: "empty" } });
  });
});
