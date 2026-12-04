import { z } from "zod";

/** `GET /v1/stats`: running totals shown on the home page (docs/specs/03-backend.md section 2.9). */
export const PublicStatsResponseSchema = z.object({
  lettersWritten: z.number().int().nonnegative(),
  lettersShared: z.number().int().nonnegative(),
});
export type PublicStatsResponse = z.infer<typeof PublicStatsResponseSchema>;
