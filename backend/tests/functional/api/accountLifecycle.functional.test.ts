import { randomUUID } from "node:crypto";
import { describe, expect, inject, it } from "vitest";
import { apiClient } from "../../support/http";
import { deletionSuite } from "../../support/suites/deletionSuite";

const client = () => apiClient(inject("apiUrl"));
const newUser = () => {
  const id = randomUUID();
  const email = `lifecycle-${id}@writenow.test`;
  return { client: client(), headers: { "x-dev-caller": `USER:${id}:${email}` }, email };
};

describe("account deletion and migration on the local server", () => {
  deletionSuite(() => Promise.resolve(newUser()));

  it("leaves letters others sent to a deleted account with their authors", async () => {
    const author = newUser();
    const reader = newUser();
    await client().request("GET", "/v1/me", { headers: reader.headers });
    const letter = await client().request("POST", "/v1/letters", {
      headers: author.headers,
      body: {
        title: "Kept",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }],
        },
      },
    });
    const letterId = (letter.body as { id: string }).id;
    await client().request("POST", `/v1/letters/${letterId}/share`, {
      headers: author.headers,
      body: {
        mode: "LINK",
        visibility: "PRIVATE",
        receiverEmail: reader.email,
        notifyReceiver: false,
      },
    });
    const deleted = await client().request("DELETE", "/v1/me", {
      headers: reader.headers,
      body: { confirm: "DELETE" },
    });
    expect(deleted.status).toBe(204);
    expect(
      (await client().request("GET", `/v1/letters/${letterId}`, { headers: author.headers }))
        .status,
    ).toBe(200);
  });

  it("migrates a verified legacy user once and emails them", async () => {
    const user = newUser();
    const me = await client().request("GET", "/v1/me", { headers: user.headers });
    const accountId = (me.body as { id: string }).id;
    const users = [
      { email: user.email, emailVerified: true },
      { email: `unverified-${randomUUID()}@writenow.test`, emailVerified: false },
    ];
    const first = await client().request("POST", "/local/run/migrate-users", { body: { users } });
    expect(first.body).toEqual({ linked: [accountId], skipped: 1 });
    const again = await client().request("POST", "/local/run/migrate-users", { body: { users } });
    expect(again.body).toEqual({ linked: [], skipped: 2 });
    const emails = (
      (await client().request("GET", `/local/recorded/email?to=${encodeURIComponent(user.email)}`))
        .body as {
        emails: { subject: string }[];
      }
    ).emails;
    expect(emails.map((email) => email.subject)).toEqual(["WriteNow has a new home"]);
    expect(
      (await client().request("POST", "/local/run/migrate-users", { body: { users: "none" } }))
        .status,
    ).toBe(400);
  });
});
