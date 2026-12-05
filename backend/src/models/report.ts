import { z } from "zod";
import { ReportReasonSchema } from "./api/reportRequest";

export const ReportStatusSchema = z.enum([
  "OPEN",
  "DISMISSED",
  "LETTER_REMOVED",
  "ACCOUNT_SUSPENDED",
]);
export type ReportStatus = z.infer<typeof ReportStatusSchema>;

/** A report (`REPORT#<reportId>` / `REPORT`, indexed by status on `GSI1`, docs/specs/03-backend.md section 3.2). */
export const ReportItemSchema = z.object({
  reportId: z.string(),
  letterId: z.string(),
  reporterAccountId: z.string(),
  authorAccountId: z.string(),
  reason: ReportReasonSchema,
  details: z.string(),
  status: ReportStatusSchema,
  createdAt: z.number(),
  resolvedBy: z.string().optional(),
  resolvedAt: z.number().optional(),
});
export type ReportItem = z.infer<typeof ReportItemSchema>;
