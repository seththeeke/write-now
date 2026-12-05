import { z } from "zod";
import { LetterTitleSchema } from "./createLetterRequest";

/** `POST /v1/letters/import` (docs/specs/03-backend.md section 2.11 rule 4): a photo uploaded with purpose `IMPORT`. */
export const ImportLetterRequestSchema = z.object({
  uploadId: z.string().min(1).max(64),
  title: LetterTitleSchema,
});
export type ImportLetterRequest = z.infer<typeof ImportLetterRequestSchema>;
