import { z } from "zod";

/** `DELETE /v1/me` (docs/specs/03-backend.md section 2.1 rule 5): the caller confirms by sending `DELETE`. */
export const DeleteMeRequestSchema = z.object({
  confirm: z.literal("DELETE", { error: 'Type "DELETE" to confirm.' }),
});
export type DeleteMeRequest = z.infer<typeof DeleteMeRequestSchema>;
