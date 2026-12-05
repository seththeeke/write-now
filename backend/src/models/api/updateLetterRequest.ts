import { z } from "zod";
import { LetterTitleSchema } from "./createLetterRequest";
import { LetterContentSchema } from "./letterContent";

/**
 * `PATCH /v1/letters/{id}`: only the fields present change, guarded by the
 * revision the editor loaded (docs/specs/03-backend.md section 2.2 rule 3).
 * `folderId: null` takes the letter out of its folder.
 */
export const UpdateLetterRequestSchema = z.strictObject({
  expectedRevision: z.number().int().nonnegative(),
  title: LetterTitleSchema.optional(),
  content: LetterContentSchema.optional(),
  fontFamily: z.string().min(1).max(64).optional(),
  stationeryKey: z.string().min(1).max(200).optional(),
  folderId: z.string().min(1).max(64).nullable().optional(),
});
export type UpdateLetterRequest = z.infer<typeof UpdateLetterRequestSchema>;
