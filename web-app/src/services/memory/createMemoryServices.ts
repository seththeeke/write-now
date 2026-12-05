import { createDevAuthService, memoryStore } from "../dev/devAuthService";
import type { AuthService, Services } from "../types";
import { createMemoryAccountService } from "./memoryAccountService";
import { createMemoryCatalogService, createMemoryContactService } from "./memoryCatalogService";
import { createMemoryHealthService } from "./memoryHealthService";

/** Every service in memory mode; state lives on each instance, never at module scope. */
export function createMemoryServices(
  auth: AuthService = createDevAuthService(memoryStore()),
): Services {
  return {
    health: createMemoryHealthService(),
    catalog: createMemoryCatalogService(),
    contact: createMemoryContactService(),
    auth,
    account: createMemoryAccountService(auth),
  };
}
