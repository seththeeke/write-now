import { z } from "zod";
import { UploadPurposeSchema } from "./api/createUploadRequest";

/**
 * An upload record in the Library table (`ACCOUNT#<accountId>` / `UPLOAD#<uploadId>`,
 * docs/specs/03-backend.md section 2.11). It starts `PENDING` and becomes `READY`
 * when a letter first references it and the object exists; `letterId` names that
 * letter, which owns the object when it is deleted.
 */
export const UploadItemSchema = z.object({
  accountId: z.string(),
  uploadId: z.string(),
  purpose: UploadPurposeSchema,
  key: z.string(),
  contentType: z.string(),
  size: z.number(),
  status: z.enum(["PENDING", "READY"]),
  createdTimestamp: z.number(),
  letterId: z.string().optional(),
});
export type UploadItem = z.infer<typeof UploadItemSchema>;
