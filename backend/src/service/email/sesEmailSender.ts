import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { FROM_ADDRESS, REPLY_TO, type Email, type EmailSender } from "./emailSender";

/**
 * The From address with an optional display name. SES takes a non-ASCII name only as a
 * MIME encoded word; an ASCII name is quoted, and line breaks never reach the header.
 */
export function fromAddress(name: string | undefined): string {
  const clean = name?.replace(/[\r\n]+/g, " ").trim();
  if (clean === undefined || clean.length === 0) return FROM_ADDRESS;
  if (/[^\x20-\x7e]/.test(clean)) {
    return `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?= <${FROM_ADDRESS}>`;
  }
  return `"${clean.replace(/["\\]/g, "\\$&")}" <${FROM_ADDRESS}>`;
}

function simpleExtras(email: Email) {
  return {
    ...(email.headers === undefined
      ? {}
      : { Headers: Object.entries(email.headers).map(([Name, Value]) => ({ Name, Value })) }),
    ...(email.attachments === undefined || email.attachments.length === 0
      ? {}
      : {
          Attachments: email.attachments.map((file) => ({
            RawContent: file.content,
            FileName: file.filename,
            ContentType: file.contentType,
            ContentDisposition: file.inline ? ("INLINE" as const) : ("ATTACHMENT" as const),
            ...(file.contentId === undefined ? {} : { ContentId: file.contentId }),
          })),
        }),
  };
}

/** Sends through SES v2 from the verified domain, replies to support unless the email names another address. */
export function createSesEmailSender(client: SESv2Client = new SESv2Client({})): EmailSender {
  return {
    async send(email) {
      await client.send(
        new SendEmailCommand({
          FromEmailAddress: fromAddress(email.fromName),
          ReplyToAddresses: [email.replyTo ?? REPLY_TO],
          Destination: { ToAddresses: [email.to] },
          Content: {
            Simple: {
              Subject: { Data: email.subject, Charset: "UTF-8" },
              Body: {
                Html: { Data: email.html, Charset: "UTF-8" },
                Text: { Data: email.text, Charset: "UTF-8" },
              },
              ...simpleExtras(email),
            },
          },
        }),
      );
    },
    status: () => Promise.resolve({ available: true, detail: `SES v2 from ${FROM_ADDRESS}.` }),
  };
}
