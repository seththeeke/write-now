import type { Logger } from "../logger";
import { createAccountsRouter } from "../controller/web-api/accounts/handler";
import { createHealthRouter } from "../controller/web-api/health/handler";
import { createLettersRouter } from "../controller/web-api/letters/handler";
import { createPublicRouter } from "../controller/web-api/public/handler";
import type { Router } from "../controller/web-api/shared/router";
import { createAccountService } from "../service/account/accountService";
import { createCatalogService } from "../service/catalog/catalogService";
import { createLetterService, UNLIMITED_CREDITS } from "../service/letter/letterService";
import { createHealthService } from "../service/health/healthService";
import {
  createLocalBlobStore,
  diskBacking,
  memoryBacking,
  type LocalBlobStore,
} from "../service/blobs/localBlobStore";
import { createUploadService } from "../service/upload/uploadService";
import type { CapabilityName, Settings } from "./settings";
import { LOCAL_SYSTEM_ACCOUNT_ID } from "./seeds";
import { createStorage, type Storage } from "./storage";
import { LOCAL_BLOBS_DIR } from "./staticFiles";

/**
 * The local composition root (docs/standards/local-development.md section 3): builds
 * every provider and bundle router once per process from the settings, so state
 * lasts until the server stops. Nothing else constructs a provider locally.
 */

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
  const uploads = createUploadService({ uploads: storage.uploads, blobs, now: Date.now });
  const catalog = createCatalogService();
  const accounts = createAccountService({
    accounts: storage.accounts,
    letters: storage.letters,
    now: Date.now,
    systemAccountId: LOCAL_SYSTEM_ACCOUNT_ID,
    log: log.child({ bundle: "accounts" }),
  });
  const routers: Record<string, Router> = {
    health: createHealthRouter({
      health: createHealthService({ stage: "LOCAL" }),
      log: log.child({ bundle: "health" }),
    }),
    public: createPublicRouter({ catalog, log: log.child({ bundle: "public" }) }),
    letters: createLettersRouter({
      accounts,
      letters: createLetterService({
        letters: storage.letters,
        catalog,
        credits: UNLIMITED_CREDITS,
        uploads,
        now: Date.now,
      }),
      uploads,
      auth: { allowDevHeader: true },
      log: log.child({ bundle: "letters" }),
    }),
    accounts: createAccountsRouter({
      accounts,
      auth: { allowDevHeader: true },
      log: log.child({ bundle: "accounts" }),
    }),
  };
  const detailOf = (name: CapabilityName): string => {
    if (name === "storage") return storage.describe;
    if (name === "blobs") return blobs.describe;
    return "No provider uses this capability yet.";
  };
  return {
    settings,
    routers,
    storage,
    blobs,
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
      void blobs.reset();
    },
  };
}
