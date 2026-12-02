import { z } from "zod";

/** The stage a response came from: the local server, Test or Prod. */
export const StageSchema = z.enum(["LOCAL", "TEST", "PROD"]);
export type Stage = z.infer<typeof StageSchema>;

/** `GET /v1/health` (docs/specs/01-baseline-infra.md section 2.2). */
export const HealthResponseSchema = z.object({
  status: z.literal("OK"),
  stage: StageSchema,
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
