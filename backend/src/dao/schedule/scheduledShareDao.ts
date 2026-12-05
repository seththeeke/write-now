import type { ScheduledShareItem } from "../../models/scheduledShareItem";

/** Scheduled shares in `ScheduledUpdateTableV2`, one per letter (docs/specs/03-backend.md section 2.10). */
export interface ScheduledShareDao {
  get(letterId: string): Promise<ScheduledShareItem | undefined>;
  put(item: ScheduledShareItem): Promise<void>;
  delete(letterId: string): Promise<void>;
  /** An account's scheduled shares, from `AccountIdIndex`. */
  listByAccount(accountId: string): Promise<ScheduledShareItem[]>;
}
