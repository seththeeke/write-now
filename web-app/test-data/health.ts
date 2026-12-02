import type { HealthResponse } from "../src/models/health";

/** Memory-mode health answer: the app runs with no backend. */
export const memoryHealth: HealthResponse = { status: "OK", stage: "LOCAL" };
