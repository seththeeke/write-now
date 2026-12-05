import { randomUUID } from "node:crypto";
import { describe, expect, inject, it } from "vitest";
import { apiClient } from "../../support/http";
import { safetySuite } from "../../support/suites/safetySuite";

const client = () => apiClient(inject("apiUrl"));
const newUser = () => {
  const id = randomUUID();
  const email = `safety-${id}@writenow.test`;
  return Promise.resolve({
    client: client(),
    headers: { "x-dev-caller": `USER:${id}:${email}` },
    email,
  });
};

describe("safety on the local server", () => {
  safetySuite(newUser);

  it("tells a blocking reader nothing of new letters, and emails support a report", async () => {
    const author = await newUser();
    const reader = await newUser();
    await client().request("GET", "/v1/me", { headers: reader.headers });
    const created = await client().request("POST", "/v1/letters", {
      headers: author.headers,
      body: {
        title: "One",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }],
        },
      },
    });
    const id = (created.body as { id: string }).id;
    const authorId = (
      (await client().request("GET", "/v1/me", { headers: author.headers })).body as { id: string }
    ).id;
    await client().request("POST", "/v1/blocks", {
      headers: reader.headers,
      body: { accountId: authorId },
    });
    await client().request("POST", `/v1/letters/${id}/share`, {
      headers: author.headers,
      body: {
        mode: "LINK",
        visibility: "PRIVATE",
        receiverEmail: reader.email,
        notifyReceiver: true,
      },
    });
    const toReader = await client().request(
      "GET",
      `/local/recorded/email?to=${encodeURIComponent(reader.email)}`,
    );
    expect((toReader.body as { emails: unknown[] }).emails).toEqual([]);
    await client().request("DELETE", `/v1/blocks/${authorId}`, { headers: reader.headers });
    await client().request("POST", "/v1/reports", {
      headers: reader.headers,
      body: { letterId: id, reason: "HARASSMENT" },
    });
    const support = await client().request(
      "GET",
      "/local/recorded/email?to=support@writenow.social",
    );
    expect(
      (support.body as { emails: { subject: string }[] }).emails.map((email) => email.subject),
    ).toContain("New report: HARASSMENT");
  });
});
