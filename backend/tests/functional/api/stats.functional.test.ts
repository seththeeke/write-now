import { randomUUID } from "node:crypto";
import { describe, expect, inject, it } from "vitest";
import { apiClient } from "../../support/http";

const client = () => apiClient(inject("apiUrl"));
const totals = async () =>
  (await client().request("GET", "/v1/stats")).body as {
    lettersWritten: number;
    lettersShared: number;
  };

/* Other files share the server, so the counts are compared as at least the flow's own. */
describe("statistics on the local server", () => {
  it("counts a letter written and shared, and emails the week's counters", async () => {
    const id = randomUUID();
    const headers = { "x-dev-caller": `USER:${id}:counted-${id}@writenow.test` };
    const before = await totals();
    const letter = await client().request("POST", "/v1/letters", {
      headers,
      body: {
        title: "Counted",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x" }] }],
        },
      },
    });
    const letterId = (letter.body as { id: string }).id;
    const shared = await client().request("POST", `/v1/letters/${letterId}/share`, {
      headers,
      body: { mode: "LINK", visibility: "PUBLIC", notifyReceiver: false },
    });
    expect(shared.status).toBe(200);
    const after = await totals();
    expect(after.lettersWritten).toBeGreaterThanOrEqual(before.lettersWritten + 1);
    expect(after.lettersShared).toBeGreaterThanOrEqual(before.lettersShared + 1);
    expect((await client().request("POST", "/local/run/weekly-stats")).status).toBe(204);
    const emails = (
      (await client().request("GET", "/local/recorded/email?to=alerts@writenow.test")).body as {
        emails: { subject: string; text: string }[];
      }
    ).emails;
    expect(emails.at(-1)?.subject).toMatch(/^WriteNow week of /);
    expect(emails.at(-1)?.text).toMatch(/Letters written: [1-9]/);
  });

  it("takes a contact message for support", async () => {
    const sent = await client().request("POST", "/v1/contact", {
      body: { name: "Ada", email: "ada@example.test", message: "Hello from the contact form" },
    });
    expect(sent.status).toBe(204);
  });
});
