import { memoryHealth } from "../../../test-data/health";
import type { HealthService } from "../types";

export function createMemoryHealthService(): HealthService {
  return { check: () => Promise.resolve({ ...memoryHealth }) };
}
