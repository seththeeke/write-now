import type { AccountDao } from "../../dao/account/accountDao";
import type { LetterDao } from "../../dao/letter/letterDao";
import type { SafetyDao } from "../../dao/safety/safetyDao";
import { ConflictError, NotFoundError } from "../../models/errors";
import type { ReportItem, ReportStatus } from "../../models/report";
import type { IdentityProvider } from "../identity/identityProvider";

export interface ReportServiceDeps {
  safety: SafetyDao;
  letters: LetterDao;
  accounts: AccountDao;
  identity: IdentityProvider;
  now: () => number;
}

export interface ReportService {
  listOpen(): Promise<ReportItem[]>;
  resolve(
    reportId: string,
    outcome: Exclude<ReportStatus, "OPEN">,
    adminAccountId: string,
  ): Promise<ReportItem>;
}

/**
 * Report resolution for the admin console (docs/specs/03-backend.md section 2.8
 * rule 4; its routes arrive with leg ADM-6). Removing a letter hides it from its
 * recipient and the public route; suspending its author also removes it and
 * stops the author signing in.
 */
export function createReportService(deps: ReportServiceDeps): ReportService {
  return {
    listOpen: () => deps.safety.openReports(),
    async resolve(reportId, outcome, adminAccountId) {
      const report = await deps.safety.report(reportId);
      if (report === undefined) throw new NotFoundError();
      const now = deps.now();
      if (!(await deps.safety.resolveReport(reportId, outcome, adminAccountId, now))) {
        throw new ConflictError("This report is already resolved.", "ALREADY_RESOLVED");
      }
      if (outcome !== "DISMISSED")
        await deps.letters.patch(report.letterId, { moderationStatus: "REMOVED" });
      if (outcome === "ACCOUNT_SUSPENDED") {
        const author = await deps.accounts.get(report.authorAccountId);
        await deps.accounts.update(report.authorAccountId, {
          suspendedAt: now,
          suspendedBy: adminAccountId,
        });
        if (author?.email !== undefined) await deps.identity.disableUser(author.email);
      }
      return { ...report, status: outcome, resolvedBy: adminAccountId, resolvedAt: now };
    },
  };
}
