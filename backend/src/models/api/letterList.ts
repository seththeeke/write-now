import { z } from "zod";
import { ShareStateSchema } from "./letter";

/** One letter in the library, without its content (docs/specs/03-backend.md section 2.2 rule 6). */
export const LetterSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  preview: z.string(),
  fontFamily: z.string(),
  stationeryKey: z.string().optional(),
  folderId: z.string().optional(),
  createdTimestamp: z.number(),
  lastModifiedTimestamp: z.number(),
  share: ShareStateSchema,
});
export type LetterSummary = z.infer<typeof LetterSummarySchema>;

/** `GET /v1/letters`: 50 per page, newest edit first. */
export const LetterListResponseSchema = z.object({
  letters: z.array(LetterSummarySchema),
  cursor: z.string().optional(),
});
export type LetterListResponse = z.infer<typeof LetterListResponseSchema>;
