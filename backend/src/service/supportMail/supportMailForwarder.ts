import { convert } from "html-to-text";
import { simpleParser, type AddressObject, type ParsedMail } from "mailparser";
import type { Logger } from "../../logger";
import type { BlobStore } from "../blobs/blobStore";
import { FROM_ADDRESS, type EmailAttachment, type EmailSender } from "../email/emailSender";

/**
 * The support mail forward (docs/specs/11-support-mail-forwarding.md section 2): one
 * inbound message, from the notification's content or the stored copy, becomes one
 * readable email to the owner with the original body, attachments and a reply-to of
 * the sender.
 */

export const FORWARDED_HEADER = "X-WriteNow-Forwarded";
export const ATTACHMENT_LIMIT_BYTES = 30 * 1024 * 1024;
const SEPARATOR = "-".repeat(40);

export interface InboundMail {
  messageId: string;
  /** The raw message when the notification carried it; absent for messages over 150 KB. */
  content?: Buffer;
}

export type ForwardOutcome = "forwarded" | "unreadable" | "skipped";

export interface SupportMailForwarder {
  forward(mail: InboundMail): Promise<ForwardOutcome>;
}

export interface SupportMailDeps {
  email: EmailSender;
  /** The store holding each message at `<keyPrefix><messageId>`. */
  blobs: Pick<BlobStore, "bytes">;
  keyPrefix: string;
  /** Where the original is kept, named in the forward: the bucket in the stages. */
  storedIn: string;
  to: string;
  log: Logger;
  parse?: (raw: Buffer) => Promise<ParsedMail>;
}

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => `&#${String(char.charCodeAt(0))};`);

const firstAddress = (field: AddressObject | AddressObject[] | undefined) =>
  (Array.isArray(field) ? field[0] : field)?.value[0];

const addressText = (field: AddressObject | AddressObject[] | undefined): string =>
  (Array.isArray(field) ? field : field === undefined ? [] : [field])
    .map((item) => item.text)
    .join(", ");

const kilobytes = (bytes: number): string => `${String(Math.max(1, Math.round(bytes / 1024)))} KB`;

/** The original HTML's body, so the forward never nests a second document. */
const htmlBody = (html: string): string => /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;

const domainOf = (address: string | undefined): string => address?.split("@")[1] ?? "unknown";

interface Split {
  attached: EmailAttachment[];
  lines: string[];
}

function splitAttachments(parsed: ParsedMail, stored: string): Split {
  const split: Split = { attached: [], lines: [] };
  let total = 0;
  parsed.attachments.forEach((file, index) => {
    const filename = file.filename ?? `attachment-${String(index + 1)}`;
    if (total + file.size > ATTACHMENT_LIMIT_BYTES) {
      split.lines.push(
        `${filename} (${kilobytes(file.size)}, not attached; original in ${stored})`,
      );
      return;
    }
    total += file.size;
    split.lines.push(`${filename} (${kilobytes(file.size)})`);
    split.attached.push({
      filename,
      contentType: file.contentType,
      content: file.content,
      inline: file.contentDisposition === "inline" && file.cid !== undefined,
      ...(file.cid === undefined ? {} : { contentId: file.cid }),
    });
  });
  return split;
}

export function createSupportMailForwarder(deps: SupportMailDeps): SupportMailForwarder {
  const parse = deps.parse ?? ((raw: Buffer) => simpleParser(raw, { keepCidLinks: true }));

  async function unreadable(messageId: string, stored: string): Promise<ForwardOutcome> {
    const text = `A message reached support@writenow.social that could not be read.\n\nThe original is in ${stored}.`;
    await deps.email.send({
      to: deps.to,
      subject: `[Support] Unreadable message ${messageId}`,
      text,
      html: `<p>${escapeHtml(text).replace(/\n\n/g, "</p><p>")}</p>`,
      headers: { [FORWARDED_HEADER]: "support" },
    });
    return "unreadable";
  }

  async function send(parsed: ParsedMail, messageId: string, stored: string): Promise<void> {
    const from = firstAddress(parsed.from);
    const replyTo = firstAddress(parsed.replyTo)?.address ?? from?.address;
    const subject = parsed.subject?.trim() ?? "";
    const { attached, lines } = splitAttachments(parsed, stored);
    const header: [string, string][] = [
      ["From", addressText(parsed.from) || "(unknown sender)"],
      ["To", addressText(parsed.to) || "support@writenow.social"],
      ["Date", parsed.date?.toUTCString() ?? "(no date)"],
      ["Subject", subject || "(no subject)"],
      ...(lines.length > 0 ? [["Attachments", lines.join(", ")] as [string, string]] : []),
      ["SES message id", messageId],
    ];
    const body =
      parsed.text ?? (typeof parsed.html === "string" ? convert(htmlBody(parsed.html)) : "");
    const text = [...header.map(([name, value]) => `${name}: ${value}`), SEPARATOR, body].join(
      "\n",
    );
    const rows = header
      .map(
        ([name, value]) =>
          `<tr><td style="padding:2px 12px 2px 0;color:#555;vertical-align:top;white-space:nowrap">${escapeHtml(name)}</td><td style="padding:2px 0">${escapeHtml(value)}</td></tr>`,
      )
      .join("");
    const original =
      typeof parsed.html === "string"
        ? htmlBody(parsed.html)
        : `<div style="white-space:pre-wrap">${escapeHtml(body)}</div>`;
    const html = `<div style="border:1px solid #ccc;border-radius:6px;padding:10px 14px;margin:0 0 16px;font:13px/1.4 sans-serif"><table style="border-collapse:collapse">${rows}</table></div>${original}`;
    await deps.email.send({
      to: deps.to,
      subject: `[Support] ${subject || "(no subject)"}`,
      text,
      html,
      fromName: `${from?.name || from?.address || "Unknown sender"} via WriteNow Support`,
      ...(replyTo === undefined || replyTo === "" ? {} : { replyTo }),
      headers: { [FORWARDED_HEADER]: "support" },
      attachments: attached,
    });
  }

  return {
    async forward({ messageId, content }) {
      const key = `${deps.keyPrefix}${messageId}`;
      const stored = `${deps.storedIn}/${key}`;
      const raw = content ?? (await deps.blobs.bytes(key));
      if (raw === undefined) throw new Error(`No stored message at ${stored}.`);
      let parsed: ParsedMail;
      try {
        parsed = await parse(raw);
      } catch (error: unknown) {
        deps.log.warn("support mail unreadable", { messageId, error });
        return unreadable(messageId, stored);
      }
      const from = firstAddress(parsed.from)?.address?.toLowerCase();
      if (parsed.headers.has(FORWARDED_HEADER.toLowerCase()) || from === FROM_ADDRESS) {
        deps.log.info("support mail skipped", { messageId, outcome: "skipped" });
        return "skipped";
      }
      await send(parsed, messageId, stored);
      deps.log.info("support mail forwarded", {
        messageId,
        senderDomain: domainOf(from),
        attachments: parsed.attachments.length,
        outcome: "forwarded",
      });
      return "forwarded";
    },
  };
}
