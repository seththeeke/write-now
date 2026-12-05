import { z } from "zod";

/** A pending scheduled share (docs/specs/03-backend.md section 2.10). */
export const ScheduledShareSchema = z.object({
  letterId: z.string(),
  title: z.string(),
  mode: z.enum(["LINK", "SECRET_CODE", "QR_CODE"]),
  visibility: z.enum(["PUBLIC", "PRIVATE"]),
  receiverEmail: z.string().optional(),
  /** ISO 8601 local date and time in `timeZone`. */
  sendAt: z.string(),
  timeZone: z.string(),
});
export type ScheduledShare = z.infer<typeof ScheduledShareSchema>;
