import type { Services } from "../types";
import { createMemoryHealthService } from "./memoryHealthService";

/** Every service in memory mode; state lives on each instance, never at module scope. */
export function createMemoryServices(): Services {
  return { health: createMemoryHealthService() };
}
