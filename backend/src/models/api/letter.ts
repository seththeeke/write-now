import { z } from "zod";
import { LetterContentSchema } from "./letterContent";

/** How a letter is shared, as both clients show it (docs/specs/03-backend.md section 2.5). */
export const ShareStateSchema = z.object({
  /** `DRAFT` until shared; legacy values (`SECRET_KEY`, `IMPORT`) pass through. */
  shareType: z.string(),
  authorization: z.enum(["PUBLIC", "PRIVATE"]),
  receiverEmail: z.string().optional(),
  sentTimestamp: z.number().optional(),
  locked: z.boolean(),
  /** The secret code; only the author receives it. */
  letterCode: z.string().optional(),
});
export type ShareState = z.infer<typeof ShareStateSchema>;

/** `GET /v1/letters/{id}`, `POST /v1/letters`: one letter in full. */
export const LetterResponseSchema = z.object({
  id: z.string(),
  accountId: z.string(),
  isAuthor: z.boolean(),
  title: z.string(),
  content: LetterContentSchema,
  fontFamily: z.string(),
  stationeryKey: z.string().optional(),
  folderId: z.string().optional(),
  revision: z.number().int().nonnegative(),
  createdTimestamp: z.number(),
  lastModifiedTimestamp: z.number(),
  share: ShareStateSchema,
  /** Presigned URLs of the letter's images by attachment id; filled by leg BE-5. */
  imageUrls: z.record(z.string(), z.string()),
  /** When the recipient first read it (docs/specs/03-backend.md section 2.7 rule 3). */
  readAt: z.number().optional(),
  /** Anonymous reads of a public letter; only its author receives it. */
  openCount: z.number().optional(),
});
export type LetterResponse = z.infer<typeof LetterResponseSchema>;
