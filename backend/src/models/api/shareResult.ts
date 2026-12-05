import { z } from "zod";
import { ShareStateSchema } from "./letter";

/** What a share returns to the author: the link, the code or QR image, and whom it replaced. */
export const ShareResultSchema = z.object({
  url: z.string(),
  /** The share's event, which its emails are keyed by. */
  eventId: z.string(),
  share: ShareStateSchema,
  letterCode: z.string().optional(),
  qrUrl: z.string().optional(),
  /** The recipient before this share, who loses access when it differs (section 2.5 rule 9). */
  previousRecipient: z.string().optional(),
});
export type ShareResult = z.infer<typeof ShareResultSchema>;
