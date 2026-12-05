import { z } from "zod";

/**
 * `POST /v1/letters/{id}/schedule`: the share request of section 2.5 plus when to
 * send it, as a local date and time (`2026-12-24T09:00`) in an IANA time zone.
 */
export const ScheduleShareRequestSchema = z
  .strictObject({
    mode: z.enum(["LINK", "SECRET_CODE", "QR_CODE"]),
    visibility: z.enum(["PUBLIC", "PRIVATE"]),
    receiverEmail: z.email().max(254).optional(),
    notifyReceiver: z.boolean().default(false),
    sendAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    timeZone: z.string().min(1).max(64),
  })
  .refine(
    (request) =>
      request.receiverEmail !== undefined ||
      (request.visibility === "PUBLIC" && request.mode !== "SECRET_CODE"),
    { error: "A private or sealed letter needs a recipient.", path: ["receiverEmail"] },
  );
export type ScheduleShareRequest = z.infer<typeof ScheduleShareRequestSchema>;
