import { z } from "zod";
import { LetterContentSchema } from "./letterContent";

/** `GET /v1/public/letters/{id}`: a public letter as anyone with its link reads it (section 2.12 rule 3). */
export const PublicLetterSchema = z.object({
  id: z.string(),
  title: z.string(),
  authorName: z.string(),
  content: LetterContentSchema,
  fontFamily: z.string(),
  stationeryKey: z.string().optional(),
  sentTimestamp: z.number().optional(),
  imageUrls: z.record(z.string(), z.string()),
});
export type PublicLetter = z.infer<typeof PublicLetterSchema>;
