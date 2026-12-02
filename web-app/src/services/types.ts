import type { HealthResponse } from "../models/health";

/** One interface per service; live and memory implementations sit behind each (web-app/README.md section 2). */

export interface HealthService {
  check(): Promise<HealthResponse>;
}

export interface Services {
  health: HealthService;
}
