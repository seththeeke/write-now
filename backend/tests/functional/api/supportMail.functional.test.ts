import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, inject, it } from "vitest";
import { apiClient } from "../../support/http";

const FIXTURES = join(import.meta.dirname, "..", "fixtures", "support-mail");
const OWNER = "owner@writenow.test";

interface Recorded {
  subject: string;
  text: string;
  html: string;
  fromName?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  attachments?: {
    filename: string;
    contentType: string;
    inline: boolean;
    contentId?: string;
    size: number;
  }[];
}

/** Posts a fixture as raw mail and returns the forward the owner received for it. */
async function deliver(fixture: string, stored = false): Promise<Recorded> {
  const base = inject("apiUrl");
  const response = await fetch(
    new URL(`/local/support-mail${stored ? "?stored=true" : ""}`, base),
    {
      method: "POST",
      headers: { "content-type": "message/rfc822" },
      body: readFileSync(join(FIXTURES, fixture)),
    },
  );
  expect(response.status).toBe(200);
  const { messageId } = (await response.json()) as { messageId: string };
  const listed = await apiClient(base).request("GET", `/local/recorded/email?to=${OWNER}`);
  const forward = (listed.body as { emails: Recorded[] }).emails.find((email) =>
    email.text.includes(`SES message id: ${messageId}`),
  );
  if (forward === undefined) throw new Error(`No forward for ${messageId}.`);
  return forward;
}

describe("support mail on the local server", () => {
  it.each([false, true])("forwards a plain message readably (stored: %s)", async (stored) => {
    const forward = await deliver("plain.eml", stored);
    expect(forward).toMatchObject({
      subject: "[Support] Cannot open my letter",
      fromName: "Jane Doe via WriteNow Support",
      replyTo: "jane@example.com",
      headers: { "X-WriteNow-Forwarded": "support" },
      attachments: [],
    });
    expect(forward.text).toContain('From: "Jane Doe" <jane@example.com>');
    expect(forward.text).toContain("Date: Sat, 12 Dec 2026 10:19:15 GMT");
    expect(forward.text).toContain("the letter my friend sent will not open.");
  });

  it("keeps HTML and its inline image", async () => {
    const forward = await deliver("html-inline-image.eml");
    expect(forward.subject).toBe("[Support] Stationery looks wrong");
    expect(forward.html).toContain(
      '<p>The <b>stationery</b> looks like this:</p><img src="cid:screen@example.com">',
    );
    expect(forward.text).toContain("The stationery looks like this:");
    expect(forward.attachments).toEqual([
      {
        filename: "screen.png",
        contentType: "image/png",
        inline: true,
        contentId: "screen@example.com",
        size: 14,
      },
    ]);
  });

  it("attaches a PDF and replies to the Reply-To address", async () => {
    const forward = await deliver("pdf-attachment.eml", true);
    expect(forward.replyTo).toBe("ana.replies@example.org");
    expect(forward.fromName).toBe("Ana via WriteNow Support");
    expect(forward.attachments).toEqual([
      { filename: "receipt.pdf", contentType: "application/pdf", inline: false, size: 13 },
    ]);
    expect(forward.text).toContain("Attachments: receipt.pdf (1 KB)");
  });

  it("still forwards a malformed message, so nothing is lost", async () => {
    const forward = await deliver("malformed.eml");
    expect(forward.subject).toMatch(/^\[Support\] /);
    expect(forward.headers).toEqual({ "X-WriteNow-Forwarded": "support" });
  });
});
