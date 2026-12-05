import { z } from "zod";

/** A folder in the library, one level deep (docs/specs/03-backend.md section 2.9). */
export const FolderSchema = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.number(),
});
export type Folder = z.infer<typeof FolderSchema>;
