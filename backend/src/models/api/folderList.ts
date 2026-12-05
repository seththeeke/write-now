import { z } from "zod";
import { FolderSchema } from "./folder";

/** `GET /v1/folders`: the caller's folders, by name. */
export const FolderListResponseSchema = z.object({ folders: z.array(FolderSchema) });
export type FolderListResponse = z.infer<typeof FolderListResponseSchema>;
