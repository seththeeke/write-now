import { ConfigError, type StageConfig } from "../config";
import { createAmplifyAuthService } from "./live/amplifyAuthService";
import { createLiveAccountService } from "./live/liveAccountService";
import { createLiveCatalogService, createLiveContactService } from "./live/liveCatalogService";
import { createLiveHealthService } from "./live/liveHealthService";
import { createIndexedDbDrafts } from "./live/indexedDbDrafts";
import { createLiveLetterService, createLiveUploadService } from "./live/liveLetterService";
import {
  createLiveInboxService,
  createLiveLibraryService,
  createLiveScheduledService,
} from "./live/liveLibraryService";
import type { AuthService, Services } from "./types";

/** Dev sign-in, which exists only in development and memory builds. */
async function devAuth(): Promise<AuthService> {
  if (!import.meta.env.DEV && import.meta.env.VITE_DATA_MODE !== "memory") {
    throw new ConfigError("auth mode dev needs a development build.");
  }
  const { createDevAuthService } = await import("./dev/devAuthService");
  return createDevAuthService();
}

/**
 * Picks live or memory services from VITE_DATA_MODE. Vite replaces the variable
 * at build time, so a live build drops the memory branch and its test data
 * entirely (web-app/README.md section 2); liveBundleGuard fails the build if not.
 */
export async function createServices(config: StageConfig): Promise<Services> {
  if (import.meta.env.VITE_DATA_MODE === "memory") {
    const { createMemoryServices } = await import("./memory/createMemoryServices");
    return createMemoryServices(await devAuth());
  }
  const auth =
    config.auth.mode === "cognito" ? createAmplifyAuthService(config.auth) : await devAuth();
  const headers = () => auth.authHeaders();
  return {
    health: createLiveHealthService(config.apiUrl),
    catalog: createLiveCatalogService(config.apiUrl),
    contact: createLiveContactService(config.apiUrl),
    auth,
    account: createLiveAccountService(config.apiUrl, headers),
    library: createLiveLibraryService(config.apiUrl, headers),
    inbox: createLiveInboxService(config.apiUrl, headers),
    scheduled: createLiveScheduledService(config.apiUrl, headers),
    letters: createLiveLetterService(config.apiUrl, headers),
    uploads: createLiveUploadService(config.apiUrl, headers),
    drafts: createIndexedDbDrafts(),
  };
}
