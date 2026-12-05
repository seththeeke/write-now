import type { AccountDao } from "../../dao/account/accountDao";
import type { NotifyDao } from "../../dao/notify/notifyDao";
import type { SafetyDao } from "../../dao/safety/safetyDao";
import type { Logger } from "../../logger";
import type { DomainEvent, LetterSharedEvent } from "../../models/events";
import { emailPreferences } from "../account/accountService";
import { SUPPORT_ADDRESS, type EmailSender } from "../email/emailSender";
import { authorNameOf } from "../inbox/authors";
import type { Rendered } from "./email/templates/layout";
import {
  accountMigrated,
  letterOpened,
  letterReceived,
  reportFiled,
  shareConfirmation,
} from "./email/templates/templates";

/** Sent markers last 30 days, past any retry (section 3.2). */
const MARKER_SECONDS = 30 * 24 * 3600;

export interface NotificationServiceDeps {
  accounts: AccountDao;
  notify: NotifyDao;
  safety: SafetyDao;
  email: EmailSender;
  siteUrl: string;
  now: () => number;
  log: Logger;
}

export interface NotificationService {
  handle(event: DomainEvent): Promise<void>;
}

/**
 * The emails each event sends (docs/specs/03-backend.md section 2.6). Each send
 * first claims `NOTIFY#<eventId>` / `email#<target>`, so a retried message never
 * sends twice (issue #113, defect L-2); a failed send gives its claim back, so the
 * retry sends it.
 */
export function createNotificationService(deps: NotificationServiceDeps): NotificationService {
  const send = async (eventId: string, to: string, email: Rendered): Promise<void> => {
    const target = to.toLowerCase();
    const expiresAt = Math.floor(deps.now() / 1000) + MARKER_SECONDS;
    if (!(await deps.notify.claim(eventId, "email", target, expiresAt))) {
      deps.log.info("notification already sent", { eventId, channel: "email" });
      return;
    }
    try {
      await deps.email.send({ to: target, ...email });
    } catch (error: unknown) {
      await deps.notify.release(eventId, "email", target);
      throw error;
    }
  };

  const shared = async (event: LetterSharedEvent): Promise<void> => {
    const author = await deps.accounts.get(event.authorAccountId);
    if (author?.email !== undefined && emailPreferences(author).emailOnShareConfirmation) {
      await send(event.eventId, author.email, shareConfirmation(event, deps.siteUrl));
    }
    if (!event.notifyReceiver || event.receiverEmail === undefined) return;
    const reader = await deps.accounts.findByEmail(event.receiverEmail);
    if (reader !== undefined && !emailPreferences(reader).emailOnReceived) return;
    /* A recipient who blocked the author hears nothing; the author sees no difference. */
    if (reader !== undefined && (await deps.safety.isBlocked(reader.id, event.authorAccountId)))
      return;
    await send(
      event.eventId,
      event.receiverEmail,
      letterReceived(event, authorNameOf(author), deps.siteUrl),
    );
  };

  return {
    async handle(event) {
      switch (event.type) {
        case "LetterShared":
          return shared(event);
        case "LetterOpened": {
          const author = await deps.accounts.get(event.authorAccountId);
          if (author?.email === undefined || !emailPreferences(author).emailOnOpened) return;
          return send(event.eventId, author.email, letterOpened(event, deps.siteUrl));
        }
        case "ReportFiled":
          return send(
            event.eventId,
            SUPPORT_ADDRESS,
            reportFiled(event.reportId, event.letterId, event.reason, event.details, deps.siteUrl),
          );
        case "AccountMigrated":
          return send(event.eventId, event.email, accountMigrated(deps.siteUrl));
      }
    },
  };
}
