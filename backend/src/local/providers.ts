import type { Logger } from "../logger";
import { createHealthRouter } from "../controller/web-api/health/handler";
import type { Router } from "../controller/web-api/shared/router";
import { createHealthService } from "../service/health/healthService";
import type { CapabilityName, Settings } from "./settings";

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
  status(): CapabilityStatus[];
  reset(): void;
}

export function createProviders(settings: Settings, log: Logger): Providers {
  const routers: Record<string, Router> = {
    health: createHealthRouter({
      health: createHealthService({ stage: "LOCAL" }),
      log: log.child({ bundle: "health" }),
    }),
  };
  return {
    settings,
    routers,
    status: () =>
      (Object.keys(settings.capabilities) as CapabilityName[]).map((name) => ({
        name,
        implementation: settings.capabilities[name],
        available: true,
        detail: "No provider uses this capability yet.",
      })),
    /* Nothing holds in-memory state until the first in-memory DAO, which registers its reset here. */
    reset: () => undefined,
  };
}
