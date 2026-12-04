import type { Services } from "../types";
import { createMemoryCatalogService, createMemoryContactService } from "./memoryCatalogService";
import { createMemoryHealthService } from "./memoryHealthService";

/** Every service in memory mode; state lives on each instance, never at module scope. */
export function createMemoryServices(): Services {
  return {
    health: createMemoryHealthService(),
    catalog: createMemoryCatalogService(),
    contact: createMemoryContactService(),
  };
}
