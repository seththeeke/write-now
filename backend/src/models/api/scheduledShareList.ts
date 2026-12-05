import { z } from "zod";
import { ScheduledShareSchema } from "./scheduledShare";

export { ScheduledShareSchema, type ScheduledShare } from "./scheduledShare";

/** `GET /v1/scheduled-shares`: the caller's pending shares, soonest first. */
export const ScheduledShareListResponseSchema = z.object({
  shares: z.array(ScheduledShareSchema),
});
export type ScheduledShareListResponse = z.infer<typeof ScheduledShareListResponseSchema>;
