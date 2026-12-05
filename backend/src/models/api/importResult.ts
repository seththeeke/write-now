import { z } from "zod";
import { LetterResponseSchema } from "./letter";

/** The imported letter and the mean confidence of its lines, 0 to 100, which the page shows as a notice. */
export const ImportResultSchema = z.object({
  letter: LetterResponseSchema,
  confidence: z.number().min(0).max(100),
});
export type ImportResult = z.infer<typeof ImportResultSchema>;
