import type { SQSBatchResponse, SQSEvent } from "aws-lambda";
import { logger, type Logger } from "../../../logger";
import { DomainEventSchema } from "../../../models/events";
import { createSesEmailSender } from "../../../service/email/sesEmailSender";
import {
  createNotificationService,
  type NotificationService,
} from "../../../service/notifications/notificationService";
import {
  createNotifyStorage,
  createDynamoStorage,
  requiredEnv,
  tableNamesFrom,
} from "../../../service/storage";

/**
 * The `notifications` controller (docs/specs/03-backend.md section 2.6): each
 * queue message is one event, parsed with zod and handed to the service. A
 * message that fails returns in the batch's failures, so SQS retries only it and
 * moves it to the dead-letter queue after three receives.
 */
export function createNotificationsHandler(
  service: NotificationService,
  log: Logger,
): (event: SQSEvent) => Promise<SQSBatchResponse> {
  return async (event) => {
    const failures: { itemIdentifier: string }[] = [];
    for (const record of event.Records) {
      try {
        const parsed = DomainEventSchema.parse(JSON.parse(record.body));
        await service.handle(parsed);
      } catch (error: unknown) {
        log.error("notification failed", { messageId: record.messageId, error });
        failures.push({ itemIdentifier: record.messageId });
      }
    }
    return { batchItemFailures: failures };
  };
}

let handle: ((event: SQSEvent) => Promise<SQSBatchResponse>) | undefined;

/** Deployed composition root: built on first use from the Lambda environment. */
export function deployedNotificationsHandler(
  env: NodeJS.ProcessEnv,
): (event: SQSEvent) => Promise<SQSBatchResponse> {
  if (handle !== undefined) return handle;
  const log = logger.child({ controller: "notifications" });
  const tables = tableNamesFrom(env);
  handle = createNotificationsHandler(
    createNotificationService({
      accounts: createDynamoStorage(tables).accounts,
      notify: createNotifyStorage(tables.library),
      email: createSesEmailSender(),
      siteUrl: requiredEnv(env, "SITE_URL"),
      now: Date.now,
      log,
    }),
    log,
  );
  return handle;
}

export const handler = (event: SQSEvent): Promise<SQSBatchResponse> =>
  deployedNotificationsHandler(process.env)(event);
