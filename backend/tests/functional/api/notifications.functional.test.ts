import { randomUUID } from "node:crypto";
import { describe, expect, inject, it } from "vitest";
import { apiClient } from "../../support/http";

const client = () => apiClient(inject("apiUrl"));
const user = () => {
  const id = randomUUID();
  const email = `notified-${id}@writenow.test`;
  return { email, headers: { "x-dev-caller": `USER:${id}:${email}` } };
};
const recorded = async (to: string) =>
  (
    (await client().request("GET", `/local/recorded/email?to=${encodeURIComponent(to)}`)).body as {
      emails: { subject: string; text: string }[];
    }
  ).emails;

describe("notifications on the local server", () => {
  it("emails the author a confirmation and the recipient a notice for each share", async () => {
    const author = user();
    const reader = user();
    await client().request("PATCH", "/v1/me", {
      headers: author.headers,
      body: { firstName: "Nia" },
    });
    const created = await client().request("POST", "/v1/letters", {
      headers: author.headers,
      body: {
        title: "Hello",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Hi" }] }],
        },
      },
    });
    const id = (created.body as { id: string }).id;
    const shared = await client().request("POST", `/v1/letters/${id}/share`, {
      headers: author.headers,
      body: {
        mode: "SECRET_CODE",
        visibility: "PRIVATE",
        receiverEmail: reader.email,
        notifyReceiver: true,
      },
    });
    const code = (shared.body as { letterCode: string }).letterCode;
    const toAuthor = await recorded(author.email);
    expect(toAuthor).toHaveLength(1);
    expect(toAuthor[0]?.subject).toBe('You sealed "Hello"');
    expect(toAuthor[0]?.text).toContain(code);
    const toReader = await recorded(reader.email);
    expect(toReader.map((email) => email.subject)).toEqual(["Nia wrote you a letter"]);
    expect(toReader[0]?.text).not.toContain(code);

    await client().request("POST", "/v1/inbox/unlock", {
      headers: reader.headers,
      body: { letterId: id, code },
    });
    await client().request("GET", `/v1/letters/${id}`, { headers: reader.headers });
    const opened = (await recorded(author.email)).filter((email) =>
      email.subject.includes("opened"),
    );
    expect(opened.map((email) => email.subject)).toEqual([`${reader.email} opened "Hello"`]);

    await client().request("POST", `/v1/letters/${id}/share`, {
      headers: author.headers,
      body: { mode: "LINK", visibility: "PUBLIC" },
    });
    expect(await recorded(author.email)).toHaveLength(3);
    expect(await recorded(reader.email)).toHaveLength(1);
  });
});
