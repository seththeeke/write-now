import type { AccountDao } from "../dao/account/accountDao";
import { createDynamoAccountDao } from "../dao/account/dynamoAccountDao";
import type { LetterDao } from "../dao/letter/letterDao";
import { createDynamoLetterDao } from "../dao/letter/dynamoLetterDao";
import { documentClient } from "../dao/shared/dynamo";
import { createDynamoNotifyDao } from "../dao/notify/dynamoNotifyDao";
import type { NotifyDao } from "../dao/notify/notifyDao";
import { createDynamoRateDao } from "../dao/rate/dynamoRateDao";
import { createDynamoReceiptDao } from "../dao/receipt/dynamoReceiptDao";
import type { ReceiptDao } from "../dao/receipt/receiptDao";
import { createDynamoSafetyDao } from "../dao/safety/dynamoSafetyDao";
import type { SafetyDao } from "../dao/safety/safetyDao";
import { createDynamoFolderDao } from "../dao/folder/dynamoFolderDao";
import type { FolderDao } from "../dao/folder/folderDao";
import { createDynamoScheduledShareDao } from "../dao/schedule/dynamoScheduledShareDao";
import type { ScheduledShareDao } from "../dao/schedule/scheduledShareDao";
import { createDynamoStatsDao } from "../dao/stats/dynamoStatsDao";
import type { StatsDao } from "../dao/stats/statsDao";
import type { RateDao } from "../dao/rate/rateDao";
import { createDynamoUploadDao } from "../dao/upload/dynamoUploadDao";
import type { UploadDao } from "../dao/upload/uploadDao";
import { createDynamoStationeryDao } from "../dao/stationery/dynamoStationeryDao";
import type { StationeryDao } from "../dao/stationery/stationeryDao";

export interface TableNames {
  account: string;
  letter: string;
  library: string;
  scheduledShare: string;
}

export interface DynamoStorage {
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
}

/**
 * The DynamoDB DAOs over a stage's tables, for composition roots: the deployed
 * handlers, which may not import DAOs themselves, and the local server's
 * `dynamodb-test` storage.
 */
export function createDynamoStorage(tables: TableNames): DynamoStorage {
  return {
    accounts: createDynamoAccountDao({
      client: documentClient,
      accountTable: tables.account,
      libraryTable: tables.library,
    }),
    letters: createDynamoLetterDao({ client: documentClient, letterTable: tables.letter }),
    uploads: createDynamoUploadDao({ client: documentClient, libraryTable: tables.library }),
    rates: createDynamoRateDao({ client: documentClient, libraryTable: tables.library }),
    notify: createDynamoNotifyDao({ client: documentClient, libraryTable: tables.library }),
    receipts: createDynamoReceiptDao({ client: documentClient, libraryTable: tables.library }),
    safety: createDynamoSafetyDao({ client: documentClient, libraryTable: tables.library }),
    folders: createDynamoFolderDao({ client: documentClient, libraryTable: tables.library }),
    stats: createDynamoStatsDao({ client: documentClient, libraryTable: tables.library }),
    scheduled: createDynamoScheduledShareDao({
      client: documentClient,
      scheduledShareTable: tables.scheduledShare,
    }),
  };
}

/** The table names a deployed bundle reads from its environment. */
/** A deployed bundle's environment variable, which its stack always sets. */
export function requiredEnv(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (value === undefined || value.length === 0) throw new Error(`${name} is not set.`);
  return value;
}

export function tableNamesFrom(env: NodeJS.ProcessEnv): TableNames {
  const read = (name: string): string => requiredEnv(env, name);
  return {
    account: read("ACCOUNT_TABLE"),
    letter: read("LETTER_TABLE"),
    library: read("LIBRARY_TABLE"),
    scheduledShare: read("SCHEDULED_SHARE_TABLE"),
  };
}

/** The Library table's counters, which every stage has, for the public bundle and the weekly job. */
export const createLibraryStorage = (
  libraryTable: string,
): { stats: StatsDao; rates: RateDao } => ({
  stats: createDynamoStatsDao({ client: documentClient, libraryTable }),
  rates: createDynamoRateDao({ client: documentClient, libraryTable }),
});

/** The stationery table's DAO, for the catalog writer. */
export const createStationeryStorage = (stationeryTable: string): StationeryDao =>
  createDynamoStationeryDao({ client: documentClient, stationeryTable });
