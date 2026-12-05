import { z } from "zod";

export const ReportReasonSchema = z.enum([
  "HARASSMENT",
  "SPAM",
  "SEXUAL_CONTENT",
  "HATE",
  "SELF_HARM",
  "OTHER",
]);

/** `POST /v1/reports` (docs/specs/03-backend.md section 2.8 rule 3). */
export const ReportRequestSchema = z.strictObject({
  letterId: z.string().min(1).max(64),
  reason: ReportReasonSchema,
  details: z.string().trim().max(500).default(""),
});
export type ReportRequest = z.infer<typeof ReportRequestSchema>;
