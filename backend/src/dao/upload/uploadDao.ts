import type { UploadItem } from "../../models/upload";

/** Upload records and the daily upload counter in the Library table (docs/specs/03-backend.md section 3). */
export interface UploadDao {
  get(accountId: string, uploadId: string): Promise<UploadItem | undefined>;
  create(upload: UploadItem): Promise<void>;
  /** Marks an upload `READY` for a letter; the first letter to reference it keeps it. */
  markReady(accountId: string, uploadId: string, letterId: string): Promise<void>;
  delete(accountId: string, uploadId: string): Promise<void>;
  /**
   * Counts one more upload for the account on `day` (`YYYY-MM-DD`, UTC) and returns
   * false, counting nothing, once the day holds `limit`.
   */
  reserve(accountId: string, day: string, limit: number): Promise<boolean>;
}
