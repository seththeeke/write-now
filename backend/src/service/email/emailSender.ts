/** One email, rendered as HTML and text (docs/specs/03-backend.md section 2.6 rule 5). */
export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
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
