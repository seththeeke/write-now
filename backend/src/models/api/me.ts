import { z } from "zod";

/** Email notices a user can turn off (docs/specs/03-backend.md section 2.1 rule 3). */
export const EmailPreferencesSchema = z.object({
  emailOnShareConfirmation: z.boolean(),
  emailOnReceived: z.boolean(),
  emailOnOpened: z.boolean(),
});
export type EmailPreferences = z.infer<typeof EmailPreferencesSchema>;

/** `GET /v1/me` and `PATCH /v1/me`. */
export const MeResponseSchema = z.object({
  id: z.string(),
  email: z.string(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  /** The effective tier; the entitlement summary joins it with leg PRM-1. */
  tier: z.enum(["FREE", "PREMIUM"]),
  isAdmin: z.boolean(),
  preferences: EmailPreferencesSchema,
  termsAcceptedVersion: z.string().optional(),
  currentTermsVersion: z.string(),
  createdTimestamp: z.number(),
});
export type MeResponse = z.infer<typeof MeResponseSchema>;
