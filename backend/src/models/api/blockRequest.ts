import { z } from "zod";

/** `POST /v1/blocks`: block an author by account, or by a letter they sent (docs/specs/03-backend.md section 2.8). */
export const BlockRequestSchema = z.union([
  z.strictObject({ accountId: z.string().min(1).max(64) }),
  z.strictObject({ letterId: z.string().min(1).max(64) }),
]);
export type BlockRequest = z.infer<typeof BlockRequestSchema>;
