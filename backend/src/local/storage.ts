import type { AccountDao } from "../dao/account/accountDao";
import { createInMemoryAccountDao } from "../dao/account/inMemoryAccountDao";
import { createInMemoryLetterDao } from "../dao/letter/inMemoryLetterDao";
import type { LetterDao } from "../dao/letter/letterDao";
import { createInMemoryNotifyDao } from "../dao/notify/inMemoryNotifyDao";
import type { NotifyDao } from "../dao/notify/notifyDao";
import { createInMemoryRateDao } from "../dao/rate/inMemoryRateDao";
import { createInMemoryReceiptDao } from "../dao/receipt/inMemoryReceiptDao";
import type { ReceiptDao } from "../dao/receipt/receiptDao";
import { createInMemorySafetyDao } from "../dao/safety/inMemorySafetyDao";
import type { SafetyDao } from "../dao/safety/safetyDao";
import { createInMemoryFolderDao } from "../dao/folder/inMemoryFolderDao";
import type { FolderDao } from "../dao/folder/folderDao";
import { createInMemoryScheduledShareDao } from "../dao/schedule/inMemoryScheduledShareDao";
import type { ScheduledShareDao } from "../dao/schedule/scheduledShareDao";
import { createInMemoryStatsDao } from "../dao/stats/inMemoryStatsDao";
import type { StatsDao } from "../dao/stats/statsDao";
import type { RateDao } from "../dao/rate/rateDao";
import { createInMemoryUploadDao } from "../dao/upload/inMemoryUploadDao";
import type { UploadDao } from "../dao/upload/uploadDao";
import { createDynamoStorage } from "../service/storage";
import type { Capabilities } from "./settings";

/** The Test stage's tables, which `dynamodb-test` reads with the project profile. */
export const TEST_TABLES = {
  account: "WriteNow-Account-Test",
  letter: "WriteNow-Document-Test",
  library: "WriteNow-Library-Test",
  scheduledShare: "WriteNow-ScheduledShare-Test",
} as const;

export interface Storage {
  accounts: AccountDao;
  letters: LetterDao;
  uploads: UploadDao;
  rates: RateDao;
  notify: NotifyDao;
  receipts: ReceiptDao;
  safety: SafetyDao;
  folders: FolderDao;
  scheduled: ScheduledShareDao;
  stats: StatsDao;
  /** Whether the DAOs hold state in this process, which seeds and resets act on. */
  inMemory: boolean;
  describe: string;
  reset(): void;
}

/** The storage capability for a preset (docs/specs/03-backend.md section 6). */
export function createStorage(choice: Capabilities["storage"]): Storage {
  if (choice === "dynamodb-test") {
    return {
      ...createDynamoStorage(TEST_TABLES),
      inMemory: false,
      describe: "The Test stage's DynamoDB tables, with the project profile.",
      reset: () => undefined,
    };
  }
  const accounts = createInMemoryAccountDao();
  const letters = createInMemoryLetterDao();
  const uploads = createInMemoryUploadDao();
  const rates = createInMemoryRateDao();
  const notify = createInMemoryNotifyDao();
  const receipts = createInMemoryReceiptDao();
  const safety = createInMemorySafetyDao();
  const folders = createInMemoryFolderDao();
  const scheduled = createInMemoryScheduledShareDao();
  const stats = createInMemoryStatsDao();
  return {
    stats,
    scheduled,
    folders,
    safety,
    notify,
    receipts,
    accounts,
    letters,
    uploads,
    rates,
    inMemory: true,
    describe: "In-memory DAOs; state lasts until the server stops or /local/reset.",
    reset: () => {
      accounts.reset();
      letters.reset();
      uploads.reset();
      rates.reset();
      notify.reset();
      receipts.reset();
      safety.reset();
      folders.reset();
      scheduled.reset();
      stats.reset();
    },
  };
}
