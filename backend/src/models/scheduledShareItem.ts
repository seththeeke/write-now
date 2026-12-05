import { z } from "zod";
import { LegacyFlagSchema } from "./letter";

/**
 * A `ScheduledUpdateTableV2` item, keyed by the letter id (docs/specs/03-backend.md
 * section 3.1). Legacy items carry `dateField` and no `sendAt`; new ones carry the
 * local send time, its time zone and the schedule's name.
 */
export const ScheduledShareItemSchema = z.object({
  id: z.string().min(1),
  accountId: z.string().min(1),
  authorization: z.enum(["PUBLIC", "PRIVATE"]).catch("PRIVATE").default("PRIVATE"),
  shareType: z.string().optional(),
  receiver: z.string().optional(),
  notifyReceiver: LegacyFlagSchema.optional(),
  sendAt: z.string().optional(),
  timeZone: z.string().optional(),
  scheduleName: z.string().optional(),
  mode: z.enum(["LINK", "SECRET_CODE", "QR_CODE"]).optional(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
  dateField: z.string().optional(),
});
export type ScheduledShareItem = z.infer<typeof ScheduledShareItemSchema>;
