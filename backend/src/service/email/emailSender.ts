/** A file sent with an email; inline parts carry the content id their HTML refers to. */
export interface EmailAttachment {
  filename: string;
  contentType: string;
  content: Buffer;
  contentId?: string;
  inline: boolean;
}

/**
 * One email, rendered as HTML and text (docs/specs/03-backend.md section 2.6 rule 5).
 * The optional fields serve the support mail forward (docs/specs/11-support-mail-forwarding.md
 * section 2.2): a sender display name, a reply-to that replaces support, extra headers and
 * attachments.
 */
export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
  fromName?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  attachments?: EmailAttachment[];
}

/** The email capability: SES v2 in the stages, a recording sink locally and in tests. */
export interface EmailSender {
  send(email: Email): Promise<void>;
  status(): Promise<{ available: boolean; detail: string }>;
}

export const FROM_ADDRESS = "noreply@writenow.social";
export const REPLY_TO = "support@writenow.social";
export const SUPPORT_ADDRESS = "support@writenow.social";

/** Keeps every email it is asked to send, newest last, for `GET /local/recorded/email` and tests. */
export function createRecordingEmailSender(): EmailSender & { sent: Email[]; reset(): void } {
  const sent: Email[] = [];
  return {
    sent,
    send: (email) => {
      sent.push({ ...email });
      return Promise.resolve();
    },
    status: () =>
      Promise.resolve({ available: true, detail: "Records emails at GET /local/recorded/email." }),
    reset: () => {
      sent.length = 0;
    },
  };
}
