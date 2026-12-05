import type { UploadItem } from "../../models/upload";

/** Upload records in the Library table (docs/specs/03-backend.md section 3). */
export interface UploadDao {
  get(accountId: string, uploadId: string): Promise<UploadItem | undefined>;
  create(upload: UploadItem): Promise<void>;
  /** Marks an upload `READY` for a letter; the first letter to reference it keeps it. */
  markReady(accountId: string, uploadId: string, letterId: string): Promise<void>;
  delete(accountId: string, uploadId: string): Promise<void>;
  /** Every upload of an account, as account deletion removes them. */
  listByAccount(accountId: string): Promise<UploadItem[]>;
}
