import { randomUUID } from "node:crypto";
import type { SNSEvent } from "aws-lambda";
import type { Logger } from "../logger";
import { createSupportMailHandler } from "../controller/sns/supportMail/handler";
import { createSupportMailForwarder } from "../service/supportMail/supportMailForwarder";
import { createAccountsRouter } from "../controller/web-api/accounts/handler";
import { createHealthRouter } from "../controller/web-api/health/handler";
import { createLettersRouter } from "../controller/web-api/letters/handler";
import { createPublicRouter } from "../controller/web-api/public/handler";
import type { Router } from "../controller/web-api/shared/router";
import { createAccountService } from "../service/account/accountService";
import { createCatalogService } from "../service/catalog/catalogService";
import { createHealthService } from "../service/health/healthService";
import {
  createLocalBlobStore,
  diskBacking,
  memoryBacking,
  type LocalBlobStore,
} from "../service/blobs/localBlobStore";
import { createLetterServices } from "../service/letterServices";
import { createSafetyRouter } from "../controller/web-api/safety/handler";
import { createSchedulesRouter } from "../controller/web-api/schedules/handler";
import { createScheduleService } from "../service/schedule/scheduleService";
import { createRecordingScheduler } from "../service/scheduler/scheduler";
import { createStatsProviders } from "./statsProviders";
import { createAccountProviders } from "./accountProviders";
import { createImportProviders } from "./importProviders";
import type { LegacyUser } from "../service/identity/identityProvider";
import type { MigrationReport } from "../service/account/userMigration";
import { createSafetyService } from "../service/safety/safetyService";
import { createRecordingEmailSender, type Email } from "../service/email/emailSender";
import { createSesEmailSender } from "../service/email/sesEmailSender";
import { createNotificationService } from "../service/notifications/notificationService";
import { eventsFor } from "./events";
import type { CapabilityName, Settings } from "./settings";
import { LOCAL_SYSTEM_ACCOUNT_ID } from "./seeds";
import { createStorage, type Storage } from "./storage";
import { LOCAL_BLOBS_DIR } from "./staticFiles";

/**
 * The local composition root (docs/standards/local-development.md section 3): builds
 * every provider and bundle router once per process from the settings, so state
 * lasts until the server stops. Nothing else constructs a provider locally.
 */

/** The web app's address on a developer machine, which share links and QR codes point at. */
export const LOCAL_SITE_URL = "http://localhost:5173";

/** Where the local support mail forward goes, read back at `GET /local/recorded/email`. */
export const LOCAL_SUPPORT_FORWARD_TO = "owner@writenow.test";
export const LOCAL_SUPPORT_MAIL_PREFIX = "support-mail/";

export interface CapabilityStatus {
  name: CapabilityName;
  implementation: string;
  available: boolean;
  detail: string;
}

export interface Providers {
  settings: Settings;
  routers: Readonly<Record<string, Router>>;
  storage: Storage;
  blobs: LocalBlobStore;
  /** Emails the recording sink holds, newest last. */
  recordedEmail: Email[];
  /** Resolves once every in-process event so far has been handled. */
  eventsSettled(): Promise<void>;
  /** Runs a recorded scheduled share now, as its schedule would. */
  runScheduledShare(letterId: string): Promise<void>;
  /** Sends the weekly statistics email now, as Monday's schedule would. */
  runWeeklyStats(): Promise<void>;
  /**
   * Delivers a raw message to the `supportMail` controller as SNS would. `stored` keeps it
   * in the blob store and leaves `content` out, as SES does for messages over 150 KB.
   */
  receiveSupportMail(raw: Buffer, stored: boolean): Promise<{ messageId: string }>;
  /** Runs the migration job over these legacy users, as the cutover would. */
  runMigrateUsers(users: LegacyUser[], notify: boolean): Promise<MigrationReport>;
  /** Set once the server listens, so blob URLs point at it. */
  setBaseUrl(url: string): void;
  status(): CapabilityStatus[];
  reset(): void;
}

export function createProviders(settings: Settings, log: Logger): Providers {
  const storage = createStorage(settings.capabilities.storage);
  let baseUrl = `http://localhost:${String(settings.port)}`;
  const blobs = createLocalBlobStore({
    backing:
      settings.capabilities.blobs === "disk" ? diskBacking(LOCAL_BLOBS_DIR) : memoryBacking(),
    baseUrl: () => baseUrl,
  });
  const catalog = createCatalogService();
  const recordedEmail = createRecordingEmailSender();
  const email = settings.capabilities.email === "ses" ? createSesEmailSender() : recordedEmail;
  const notificationsLog = log.child({ controller: "notifications" });
  const notifications = createNotificationService({
    accounts: storage.accounts,
    notify: storage.notify,
    safety: storage.safety,
    email,
    siteUrl: LOCAL_SITE_URL,
    now: Date.now,
    log: notificationsLog,
  });
  const events = eventsFor(
    settings.capabilities.events,
    (event) => notifications.handle(event),
    notificationsLog,
  );
  const scheduler = createRecordingScheduler();
  const counted = createStatsProviders({ stats: storage.stats, rates: storage.rates, email, log });
  const services = createLetterServices({
    storage,
    blobs,
    catalog,
    siteUrl: LOCAL_SITE_URL,
    events: events.publisher,
    scheduler,
    stats: counted.stats,
    now: Date.now,
  });
  const schedules = createScheduleService({
    scheduled: storage.scheduled,
    letters: storage.letters,
    accounts: storage.accounts,
    shares: services.shares,
    scheduler,
    now: Date.now,
  });
  const importing = createImportProviders({
    choice: settings.capabilities.ocr,
    storage,
    blobs,
    letters: services.letters,
  });
  const owned = createAccountProviders({
    storage,
    letterService: services.letters,
    blobs,
    events: events.publisher,
    log,
  });
  const accounts = createAccountService({
    stats: counted.stats,
    accounts: storage.accounts,
    letters: storage.letters,
    now: Date.now,
    systemAccountId: LOCAL_SYSTEM_ACCOUNT_ID,
    log: log.child({ bundle: "accounts" }),
  });
  const supportLog = log.child({ controller: "supportMail" });
  const supportMail = createSupportMailHandler(
    createSupportMailForwarder({
      email,
      blobs,
      keyPrefix: LOCAL_SUPPORT_MAIL_PREFIX,
      storedIn: "local blobs",
      to: LOCAL_SUPPORT_FORWARD_TO,
      log: supportLog,
    }),
    supportLog,
  );
  const routers: Record<string, Router> = {
    health: createHealthRouter({
      health: createHealthService({ stage: "LOCAL" }),
      log: log.child({ bundle: "health" }),
    }),
    public: createPublicRouter({
      catalog,
      publicLetters: services.publicLetters,
      stats: counted.stats,
      contact: counted.contact,
      log: log.child({ bundle: "public" }),
    }),
    letters: createLettersRouter({
      ...services,
      imports: importing.imports,
      accounts,
      auth: { allowDevHeader: true },
      log: log.child({ bundle: "letters" }),
    }),
    safety: createSafetyRouter({
      accounts,
      safety: createSafetyService({
        safety: storage.safety,
        letters: storage.letters,
        accounts: storage.accounts,
        events: events.publisher,
        now: Date.now,
      }),
      auth: { allowDevHeader: true },
      log: log.child({ bundle: "safety" }),
    }),
    schedules: createSchedulesRouter({
      accounts,
      schedules,
      auth: { allowDevHeader: true },
      log: log.child({ bundle: "schedules" }),
    }),
    accounts: createAccountsRouter({
      accounts,
      deletion: owned.deletion,
      auth: { allowDevHeader: true },
      log: log.child({ bundle: "accounts" }),
    }),
  };
  const detailOf = (name: CapabilityName): string => {
    if (name === "storage") return storage.describe;
    if (name === "blobs") return blobs.describe;
    if (name === "events") return events.describe;
    if (name === "ocr") return importing.detail;
    if (name === "idp")
      return "An in-memory user directory; POST /local/run/migrate-users runs the migration.";
    if (name === "scheduler")
      return "Records schedules; POST /local/run/scheduled-share/<letterId> runs one.";
    if (name === "email") {
      return email === recordedEmail
        ? "Records emails at GET /local/recorded/email."
        : "SES v2 with the project profile.";
    }
    return "No provider uses this capability yet.";
  };
  return {
    settings,
    routers,
    storage,
    blobs,
    recordedEmail: recordedEmail.sent,
    eventsSettled: events.settled,
    runScheduledShare: (letterId) => schedules.run(letterId),
    runWeeklyStats: () => counted.weekly.send(),
    receiveSupportMail: async (raw, stored) => {
      const messageId = randomUUID();
      if (stored)
        await blobs.put(`${LOCAL_SUPPORT_MAIL_PREFIX}${messageId}`, raw, "message/rfc822");
      const notification = {
        notificationType: "Received",
        mail: { messageId },
        ...(stored ? {} : { content: raw.toString("base64") }),
      };
      await supportMail({
        Records: [{ Sns: { Message: JSON.stringify(notification) } }],
      } as unknown as SNSEvent);
      return { messageId };
    },
    runMigrateUsers: async (users, notify) => {
      const report = await owned.migrate(users, notify);
      await events.settled();
      return report;
    },
    setBaseUrl: (url) => {
      baseUrl = url;
    },
    status: () =>
      (Object.keys(settings.capabilities) as CapabilityName[]).map((name) => ({
        name,
        implementation: settings.capabilities[name],
        available: true,
        detail: detailOf(name),
      })),
    reset: () => {
      storage.reset();
      recordedEmail.reset();
      scheduler.reset();
      owned.reset();
      void blobs.reset();
    },
  };
}
