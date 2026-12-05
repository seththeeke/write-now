import { z } from "zod";

/**
 * A presigned `POST`: the client sends `fields` and then the file as form data to
 * `url` before `expiresAt`, and references the upload by `uploadId`.
 */
export const UploadTicketSchema = z.object({
  uploadId: z.string(),
  url: z.string(),
  fields: z.record(z.string(), z.string()),
  expiresAt: z.number(),
});
export type UploadTicket = z.infer<typeof UploadTicketSchema>;
