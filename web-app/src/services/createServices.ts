import type { StageConfig } from "../config";
import { createLiveCatalogService, createLiveContactService } from "./live/liveCatalogService";
import { createLiveHealthService } from "./live/liveHealthService";
import type { Services } from "./types";

/**
 * Picks live or memory services from VITE_DATA_MODE. Vite replaces the variable
 * at build time, so a live build drops the memory branch and its test data
 * entirely (web-app/README.md section 2); liveBundleGuard fails the build if not.
 */
export async function createServices(config: StageConfig): Promise<Services> {
  if (import.meta.env.VITE_DATA_MODE === "memory") {
    const { createMemoryServices } = await import("./memory/createMemoryServices");
    return createMemoryServices();
  }
  return {
    health: createLiveHealthService(config.apiUrl),
    catalog: createLiveCatalogService(config.apiUrl),
    contact: createLiveContactService(config.apiUrl),
  };
}
