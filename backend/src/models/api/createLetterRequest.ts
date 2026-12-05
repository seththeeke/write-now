import { z } from "zod";
import { LetterContentSchema } from "./letterContent";

export const LetterTitleSchema = z.string().trim().max(200);

/** `POST /v1/letters`: a new draft. */
export const CreateLetterRequestSchema = z.strictObject({
  title: LetterTitleSchema.default(""),
  content: LetterContentSchema,
  fontFamily: z.string().min(1).max(64),
  stationeryKey: z.string().min(1).max(200).optional(),
  folderId: z.string().min(1).max(64).optional(),
});
export type CreateLetterRequest = z.infer<typeof CreateLetterRequestSchema>;
