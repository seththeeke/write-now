import type { SNSEvent } from "aws-lambda";
import { z } from "zod";
import { logger, type Logger } from "../../../logger";
import { createS3BlobStore } from "../../../service/blobs/s3BlobStore";
import { createSesEmailSender } from "../../../service/email/sesEmailSender";
import { requiredEnv } from "../../../service/storage";
import {
  createSupportMailForwarder,
  type InboundMail,
  type SupportMailForwarder,
} from "../../../service/supportMail/supportMailForwarder";

/**
 * The `supportMail` controller (docs/specs/11-support-mail-forwarding.md section 2.1):
 * each SNS record carries one SES inbound notification, parsed with zod. Its Base64
 * `content` is the message; without it the service reads the stored copy. An error
 * fails the invocation so SNS retries it and, after the last retry, the dead-letter
 * queue keeps it.
 */

const SesNotificationSchema = z.object({
  notificationType: z.literal("Received"),
  mail: z.object({ messageId: z.string().min(1) }),
  content: z.string().optional(),
});

const SnsEventSchema = z.object({
  Records: z.array(z.object({ Sns: z.object({ Message: z.string() }) })).min(1),
});

/** The inbound messages an SNS event carries. */
export function inboundMail(event: unknown): InboundMail[] {
  return SnsEventSchema.parse(event).Records.map((record) => {
    const notification = SesNotificationSchema.parse(JSON.parse(record.Sns.Message));
    return {
      messageId: notification.mail.messageId,
      ...(notification.content === undefined
        ? {}
        : { content: Buffer.from(notification.content, "base64") }),
    };
  });
}

export function createSupportMailHandler(
  forwarder: SupportMailForwarder,
  log: Logger,
): (event: SNSEvent) => Promise<void> {
  return async (event) => {
    for (const mail of inboundMail(event)) {
      try {
        await forwarder.forward(mail);
      } catch (error: unknown) {
        log.error("support mail failed", { messageId: mail.messageId, error });
        throw error;
      }
    }
  };
}

let handle: ((event: SNSEvent) => Promise<void>) | undefined;

/** Deployed composition root: built on first use from the Lambda environment. */
export function deployedSupportMailHandler(
  env: NodeJS.ProcessEnv,
): (event: SNSEvent) => Promise<void> {
  if (handle !== undefined) return handle;
  const log = logger.child({ controller: "supportMail" });
  const bucket = requiredEnv(env, "SUPPORT_MAIL_BUCKET");
  handle = createSupportMailHandler(
    createSupportMailForwarder({
      email: createSesEmailSender(),
      blobs: createS3BlobStore({ bucket }),
      keyPrefix: "",
      storedIn: bucket,
      to: requiredEnv(env, "SUPPORT_FORWARD_TO"),
      log,
    }),
    log,
  );
  return handle;
}

export const handler = (event: SNSEvent): Promise<void> =>
  deployedSupportMailHandler(process.env)(event);
