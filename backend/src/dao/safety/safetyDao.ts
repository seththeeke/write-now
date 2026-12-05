import type { ReportItem, ReportStatus } from "../../models/report";

/** Blocks and reports in the Library table (docs/specs/03-backend.md sections 2.8 and 3.2). */
export interface SafetyDao {
  block(blockerId: string, blockedId: string, at: number): Promise<void>;
  unblock(blockerId: string, blockedId: string): Promise<void>;
  blocks(blockerId: string): Promise<{ accountId: string; createdAt: number }[]>;
  isBlocked(blockerId: string, authorId: string): Promise<boolean>;
  /** Files a report and marks the letter reported by the reporter, in one transaction. */
  fileReport(report: ReportItem): Promise<void>;
  /** The letters an account reported, which its inbox leaves out. */
  reportedBy(accountId: string): Promise<Set<string>>;
  report(reportId: string): Promise<ReportItem | undefined>;
  openReports(): Promise<ReportItem[]>;
  /** Resolves an open report; false when it is not open. */
  resolveReport(
    reportId: string,
    status: Exclude<ReportStatus, "OPEN">,
    by: string,
    at: number,
  ): Promise<boolean>;
}
