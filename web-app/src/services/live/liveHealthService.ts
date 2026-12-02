import { HealthResponseSchema } from "../../models/health";
import type { HealthService } from "../types";
import { getJson } from "./http";

export function createLiveHealthService(apiUrl: string): HealthService {
  return { check: () => getJson(apiUrl, "/v1/health", HealthResponseSchema) };
}
