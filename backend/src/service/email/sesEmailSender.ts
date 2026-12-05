import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import { FROM_ADDRESS, REPLY_TO, type EmailSender } from "./emailSender";

/** Sends through SES v2 from the verified domain, replies to support. */
export function createSesEmailSender(client: SESv2Client = new SESv2Client({})): EmailSender {
  return {
    async send(email) {
      await client.send(
        new SendEmailCommand({
          FromEmailAddress: FROM_ADDRESS,
          ReplyToAddresses: [REPLY_TO],
          Destination: { ToAddresses: [email.to] },
          Content: {
            Simple: {
              Subject: { Data: email.subject, Charset: "UTF-8" },
              Body: {
                Html: { Data: email.html, Charset: "UTF-8" },
                Text: { Data: email.text, Charset: "UTF-8" },
              },
            },
          },
        }),
      );
    },
    status: () => Promise.resolve({ available: true, detail: `SES v2 from ${FROM_ADDRESS}.` }),
  };
}
