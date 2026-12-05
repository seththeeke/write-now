import { z } from "zod";

/** `POST /v1/letters/{id}/share` (docs/specs/03-backend.md section 2.5). */
export const ShareLetterRequestSchema = z
  .strictObject({
    mode: z.enum(["LINK", "SECRET_CODE", "QR_CODE"]),
    visibility: z.enum(["PUBLIC", "PRIVATE"]),
    receiverEmail: z.email().max(254).optional(),
    notifyReceiver: z.boolean().default(false),
  })
  .refine(
    (request) =>
      request.receiverEmail !== undefined ||
      (request.visibility === "PUBLIC" && request.mode !== "SECRET_CODE"),
    { error: "A private or sealed letter needs a recipient.", path: ["receiverEmail"] },
  );
export type ShareLetterRequest = z.infer<typeof ShareLetterRequestSchema>;
