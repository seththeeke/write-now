import { z } from "zod";

/** `POST /v1/folders`, `PATCH /v1/folders/{id}`: a folder's name, 1 to 60 characters. */
export const FolderRequestSchema = z.strictObject({ name: z.string().trim().min(1).max(60) });
export type FolderRequest = z.infer<typeof FolderRequestSchema>;
