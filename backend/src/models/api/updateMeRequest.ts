import { z } from "zod";

const Name = z.string().trim().min(1).max(50);

/** `PATCH /v1/me`: every field optional; only those present change. */
export const UpdateMeRequestSchema = z.strictObject({
  firstName: Name.optional(),
  lastName: Name.optional(),
  emailOnShareConfirmation: z.boolean().optional(),
  emailOnReceived: z.boolean().optional(),
  emailOnOpened: z.boolean().optional(),
  termsAcceptedVersion: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});
export type UpdateMeRequest = z.infer<typeof UpdateMeRequestSchema>;
