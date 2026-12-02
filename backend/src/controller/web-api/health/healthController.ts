import { HealthResponseSchema } from "../../../models/api/health";
import type { HealthService } from "../../../service/health/healthService";
import { json } from "../shared/responses";
import type { Controller } from "../shared/router";

/** `GET /v1/health`: public, returns the status and stage. */
export function createHealthController(service: HealthService): Controller {
  return () => Promise.resolve(json(200, HealthResponseSchema.parse(service.check())));
}
