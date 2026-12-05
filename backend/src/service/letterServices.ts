import type { AccountDao } from "../dao/account/accountDao";
import type { LetterDao } from "../dao/letter/letterDao";
import type { RateDao } from "../dao/rate/rateDao";
import type { ReceiptDao } from "../dao/receipt/receiptDao";
import type { SafetyDao } from "../dao/safety/safetyDao";
import type { UploadDao } from "../dao/upload/uploadDao";
import type { BlobStore } from "./blobs/blobStore";
import type { CatalogService } from "./catalog/catalogService";
import type { EventPublisher } from "./events/eventPublisher";
import { createInboxService, type InboxService } from "./inbox/inboxService";
import { createLetterService, UNLIMITED_CREDITS, type LetterService } from "./letter/letterService";
import { createPublicLetterService, type PublicLetterService } from "./letter/publicLetterService";
import { createRateLimiter } from "./rate/rateLimiter";
import { qrPng } from "./share/qrCode";
import { createShareService, type ShareService } from "./share/shareService";
import { createUploadService, type UploadService } from "./upload/uploadService";

export interface LetterServices {
  letters: LetterService;
  uploads: UploadService;
  shares: ShareService;
  inbox: InboxService;
  publicLetters: PublicLetterService;
}

export interface LetterServicesDeps {
  storage: {
    accounts: AccountDao;
    letters: LetterDao;
    uploads: UploadDao;
    rates: RateDao;
    receipts: ReceiptDao;
    safety: SafetyDao;
  };
  blobs: BlobStore;
  catalog: CatalogService;
  siteUrl: string;
  events: EventPublisher;
  now: () => number;
}

/**
 * The letter services over one storage and blob store, for the composition roots
 * (the deployed handlers and the local server), which build the same graph.
 */
export function createLetterServices(deps: LetterServicesDeps): LetterServices {
  const { storage, now } = deps;
  const limiter = createRateLimiter(storage.rates, now);
  const uploads = createUploadService({
    uploads: storage.uploads,
    blobs: deps.blobs,
    limiter,
    now,
  });
  const letters = createLetterService({
    letters: storage.letters,
    catalog: deps.catalog,
    credits: UNLIMITED_CREDITS,
    uploads,
    receipts: storage.receipts,
    events: deps.events,
    now,
  });
  return {
    letters,
    uploads,
    shares: createShareService({
      letters: storage.letters,
      limiter,
      blobs: deps.blobs,
      siteUrl: deps.siteUrl,
      qr: qrPng,
      events: deps.events,
      now,
    }),
    inbox: createInboxService({
      safety: storage.safety,
      letters: storage.letters,
      accounts: storage.accounts,
      letterService: letters,
      limiter,
    }),
    publicLetters: createPublicLetterService({
      letters: storage.letters,
      accounts: storage.accounts,
      uploads,
    }),
  };
}
