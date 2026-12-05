import type { Folder } from "../../models/api/folder";

/** Folders in the Library table (`ACCOUNT#<accountId>` / `FOLDER#<folderId>`, docs/specs/03-backend.md section 3.2). */
export interface FolderDao {
  list(accountId: string): Promise<Folder[]>;
  get(accountId: string, folderId: string): Promise<Folder | undefined>;
  put(accountId: string, folder: Folder): Promise<void>;
  delete(accountId: string, folderId: string): Promise<void>;
}
