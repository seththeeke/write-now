import { z } from "zod";

/** `POST /v1/inbox/unlock`: a sealed letter's code, matched without regard to case. */
export const UnlockRequestSchema = z.strictObject({
  letterId: z.string().min(1).max(64),
  code: z.string().trim().min(1).max(16),
});
export type UnlockRequest = z.infer<typeof UnlockRequestSchema>;
