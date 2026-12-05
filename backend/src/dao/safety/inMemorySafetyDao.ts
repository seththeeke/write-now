import type { ReportItem } from "../../models/report";
import type { SafetyDao } from "./safetyDao";

export function createInMemorySafetyDao(): SafetyDao & { reset(): void } {
  const blocked = new Map<string, Map<string, number>>();
  const reports = new Map<string, ReportItem>();
  const reported = new Map<string, Set<string>>();
  return {
    block(blockerId, blockedId, at) {
      const mine = blocked.get(blockerId) ?? new Map<string, number>();
      mine.set(blockedId, at);
      blocked.set(blockerId, mine);
      return Promise.resolve();
    },
    unblock(blockerId, blockedId) {
      blocked.get(blockerId)?.delete(blockedId);
      return Promise.resolve();
    },
    blocks: (blockerId) =>
      Promise.resolve(
        [...(blocked.get(blockerId) ?? new Map<string, number>())].map(
          ([accountId, createdAt]) => ({ accountId, createdAt }),
        ),
      ),
    isBlocked: (blockerId, authorId) =>
      Promise.resolve(blocked.get(blockerId)?.has(authorId) === true),
    fileReport(report) {
      reports.set(report.reportId, structuredClone(report));
      const mine = reported.get(report.reporterAccountId) ?? new Set<string>();
      mine.add(report.letterId);
      reported.set(report.reporterAccountId, mine);
      return Promise.resolve();
    },
    reportedBy: (accountId) => Promise.resolve(new Set(reported.get(accountId))),
    deleteOwned: (accountId) => {
      blocked.delete(accountId);
      reported.delete(accountId);
      return Promise.resolve();
    },
    report: (reportId) => Promise.resolve(structuredClone(reports.get(reportId))),
    openReports: () =>
      Promise.resolve(
        [...reports.values()]
          .filter((report) => report.status === "OPEN")
          .sort((a, b) => a.createdAt - b.createdAt),
      ),
    resolveReport(reportId, status, by, at) {
      const report = reports.get(reportId);
      if (report?.status !== "OPEN") return Promise.resolve(false);
      Object.assign(report, { status, resolvedBy: by, resolvedAt: at });
      return Promise.resolve(true);
    },
    reset: () => {
      blocked.clear();
      reports.clear();
      reported.clear();
    },
  };
}
