import { z } from "zod";

export const UploadPurposeSchema = z.enum(["LETTER_IMAGE", "IMPORT", "KNOWLEDGE"]);
export type UploadPurpose = z.infer<typeof UploadPurposeSchema>;

/** `POST /v1/uploads`: what the client is about to upload (docs/specs/03-backend.md section 2.11). */
export const CreateUploadRequestSchema = z.strictObject({
  purpose: UploadPurposeSchema,
  contentType: z.string().min(1).max(100),
  size: z.number().int().positive(),
});
export type CreateUploadRequest = z.infer<typeof CreateUploadRequestSchema>;
