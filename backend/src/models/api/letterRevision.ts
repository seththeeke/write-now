import { z } from "zod";

/** `PATCH /v1/letters/{id}`: the saved revision and the server's time, shown as "Saved at" (issue #105). */
export const LetterRevisionResponseSchema = z.object({
  revision: z.number().int().positive(),
  lastModifiedTimestamp: z.number(),
});
export type LetterRevisionResponse = z.infer<typeof LetterRevisionResponseSchema>;
