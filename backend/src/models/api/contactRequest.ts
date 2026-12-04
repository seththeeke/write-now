import { z } from "zod";

/**
 * `POST /v1/contact` (docs/specs/03-backend.md section 2.10). `website` is a
 * honeypot field people never see; a request that fills it is accepted and dropped.
 */
export const ContactRequestSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  message: z.string().trim().min(1).max(2000),
  website: z.string().max(200).optional(),
});
export type ContactRequest = z.infer<typeof ContactRequestSchema>;
