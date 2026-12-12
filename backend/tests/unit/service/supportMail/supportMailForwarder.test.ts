import { describe, expect, it, vi } from "vitest";
import { createRecordingEmailSender } from "../../../../src/service/email/emailSender";
import {
  ATTACHMENT_LIMIT_BYTES,
  createSupportMailForwarder,
  type SupportMailDeps,
} from "../../../../src/service/supportMail/supportMailForwarder";
import { memoryLogger } from "../../../support/events";

const mime = (headers: string[], body: string): Buffer =>
  Buffer.from([...headers, "", body].join("\r\n"));

const PLAIN = mime(
  [
    "From: Jane Doe <jane@example.com>",
    "To: support@writenow.social",
    "Subject: Cannot open my letter",
    "Date: Sat, 12 Dec 2026 10:19:15 +0000",
    "Content-Type: text/plain; charset=utf-8",
  ],
  "Hello,\r\nmy letter will not open.\r\n",
);

const HTML_WITH_FILES = mime(
  [
    "From: bob@example.com",
    "Reply-To: Bob Help <bob-replies@example.com>",
    "To: support@writenow.social",
    "Subject: Screenshot <attached>",
    "MIME-Version: 1.0",
    'Content-Type: multipart/mixed; boundary="outer"',
  ],
  [
    "--outer",
    'Content-Type: multipart/related; boundary="rel"',
    "",
    "--rel",
    "Content-Type: text/html; charset=utf-8",
    "",
    '<html><head><style>p{}</style></head><body><p>See <img src="cid:shot@x"></p></body></html>',
    "--rel",
    "Content-Type: image/png",
    "Content-Transfer-Encoding: base64",
    "Content-ID: <shot@x>",
    'Content-Disposition: inline; filename="shot.png"',
    "",
    Buffer.from("png-bytes").toString("base64"),
    "--rel--",
    "--outer",
    "Content-Type: application/pdf",
    "Content-Transfer-Encoding: base64",
    'Content-Disposition: attachment; filename="report.pdf"',
    "",
    Buffer.from("pdf-bytes").toString("base64"),
    "--outer",
    "Content-Type: application/octet-stream",
    "Content-Transfer-Encoding: base64",
    "Content-Disposition: attachment",
    "",
    Buffer.from("unnamed").toString("base64"),
    "--outer--",
  ].join("\r\n"),
);

function setup(overrides: Partial<SupportMailDeps> = {}) {
  const email = createRecordingEmailSender();
  const { log, entries } = memoryLogger();
  const blobs = { bytes: vi.fn(() => Promise.resolve<Buffer | undefined>(undefined)) };
  const forwarder = createSupportMailForwarder({
    email,
    blobs,
    keyPrefix: "",
    storedIn: "write-now-support-email-bucket",
    to: "owner@example.com",
    log,
    ...overrides,
  });
  return { forwarder, sent: email.sent, blobs, entries };
}

describe("support mail forwarder", () => {
  it("forwards a plain message with a header block, reply-to and display name", async () => {
    const { forwarder, sent, entries } = setup();
    expect(await forwarder.forward({ messageId: "m1", content: PLAIN })).toBe("forwarded");
    const [email] = sent;
    expect(email).toMatchObject({
      to: "owner@example.com",
      subject: "[Support] Cannot open my letter",
      fromName: "Jane Doe via WriteNow Support",
      replyTo: "jane@example.com",
      headers: { "X-WriteNow-Forwarded": "support" },
      attachments: [],
    });
    expect(email?.text).toBe(
      [
        'From: "Jane Doe" <jane@example.com>',
        "To: support@writenow.social",
        "Date: Sat, 12 Dec 2026 10:19:15 GMT",
        "Subject: Cannot open my letter",
        "SES message id: m1",
        "-".repeat(40),
        "Hello,\nmy letter will not open.\n",
      ].join("\n"),
    );
    expect(email?.html).toContain("&#34;Jane Doe&#34; &#60;jane@example.com&#62;");
    expect(email?.html).toContain('<div style="white-space:pre-wrap">Hello,\nmy letter');
    const logged = entries().find((entry) => entry["message"] === "support mail forwarded");
    expect(logged).toMatchObject({ messageId: "m1", senderDomain: "example.com" });
    expect(JSON.stringify(logged)).not.toContain("Cannot open");
  });

  it("keeps the original HTML body, inline images and attachments", async () => {
    const { forwarder, sent } = setup();
    await forwarder.forward({ messageId: "m2", content: HTML_WITH_FILES });
    const [email] = sent;
    expect(email?.subject).toBe("[Support] Screenshot <attached>");
    expect(email?.replyTo).toBe("bob-replies@example.com");
    expect(email?.fromName).toBe("bob@example.com via WriteNow Support");
    expect(email?.html).toContain('<p>See <img src="cid:shot@x"></p>');
    expect(email?.html).not.toContain("<body");
    expect(email?.html).toContain("Screenshot &#60;attached&#62;");
    expect(
      email?.attachments?.map(({ content, ...file }) => ({ ...file, body: String(content) })),
    ).toEqual([
      {
        filename: "shot.png",
        contentType: "image/png",
        inline: true,
        contentId: "shot@x",
        body: "png-bytes",
      },
      { filename: "report.pdf", contentType: "application/pdf", inline: false, body: "pdf-bytes" },
      {
        filename: "attachment-3",
        contentType: "application/octet-stream",
        inline: false,
        body: "unnamed",
      },
    ]);
    expect(email?.text).toContain(
      "Attachments: shot.png (1 KB), report.pdf (1 KB), attachment-3 (1 KB)",
    );
    expect(email?.text).toMatch(/-{40}\nSee \[cid:shot@x\]$/);
  });

  it("names a message without subject, sender or date", async () => {
    const { forwarder, sent } = setup();
    await forwarder.forward({ messageId: "m3", content: mime(["X-Note: bare"], "body") });
    expect(sent[0]).toMatchObject({
      subject: "[Support] (no subject)",
      fromName: "Unknown sender via WriteNow Support",
    });
    expect(sent[0]).not.toHaveProperty("replyTo");
    expect(sent[0]?.text).toContain(
      "From: (unknown sender)\nTo: support@writenow.social\nDate: (no date)",
    );
  });

  it("reads the stored copy under the prefix when the notification has no content", async () => {
    const { forwarder, sent, blobs } = setup({ keyPrefix: "support-mail/" });
    blobs.bytes.mockResolvedValueOnce(PLAIN);
    expect(await forwarder.forward({ messageId: "big" })).toBe("forwarded");
    expect(blobs.bytes).toHaveBeenCalledWith("support-mail/big");
    expect(sent).toHaveLength(1);
    await expect(forwarder.forward({ messageId: "gone" })).rejects.toThrow(
      "No stored message at write-now-support-email-bucket/support-mail/gone.",
    );
  });

  it("leaves attachments past the limit off and lists them", async () => {
    const big = {
      filename: "huge.zip",
      contentType: "application/zip",
      content: Buffer.from("z"),
      size: ATTACHMENT_LIMIT_BYTES,
      contentDisposition: "attachment",
    };
    const small = { ...big, filename: "small.txt", size: 10 };
    const parse = vi.fn(() =>
      Promise.resolve({ headers: new Map(), attachments: [small, big], html: false, text: "t" }),
    );
    const { forwarder, sent } = setup({ parse: parse as never });
    await forwarder.forward({ messageId: "m4", content: Buffer.from("x") });
    expect(sent[0]?.attachments?.map((file) => file.filename)).toEqual(["small.txt"]);
    expect(sent[0]?.text).toContain(
      "huge.zip (30720 KB, not attached; original in write-now-support-email-bucket/m4)",
    );
  });

  it("forwards a notice when the message cannot be parsed", async () => {
    const parse = vi.fn(() => Promise.reject(new Error("broken")));
    const { forwarder, sent, entries } = setup({ parse });
    expect(await forwarder.forward({ messageId: "m5", content: Buffer.from("x") })).toBe(
      "unreadable",
    );
    expect(sent[0]).toMatchObject({
      subject: "[Support] Unreadable message m5",
      headers: { "X-WriteNow-Forwarded": "support" },
    });
    expect(sent[0]?.text).toContain("write-now-support-email-bucket/m5");
    expect(sent[0]?.html).toContain("</p><p>");
    expect(entries().some((entry) => entry["message"] === "support mail unreadable")).toBe(true);
  });

  it("skips its own forwards and mail from the noreply address", async () => {
    const { forwarder, sent } = setup();
    const forwarded = mime(["From: a@example.com", "X-WriteNow-Forwarded: support"], "x");
    const noreply = mime(["From: NoReply@WriteNow.social"], "x");
    expect(await forwarder.forward({ messageId: "a", content: forwarded })).toBe("skipped");
    expect(await forwarder.forward({ messageId: "b", content: noreply })).toBe("skipped");
    expect(sent).toEqual([]);
  });
});
