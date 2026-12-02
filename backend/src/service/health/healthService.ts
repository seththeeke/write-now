import type { HealthResponse, Stage } from "../../models/api/health";

export interface HealthService {
  check(): HealthResponse;
}

export function createHealthService(deps: { stage: Stage }): HealthService {
  return {
    check: () => ({ status: "OK", stage: deps.stage }),
  };
}
