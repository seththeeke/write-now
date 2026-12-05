import { z } from "zod";
import { StoredTimestampSchema } from "./timestamps";

/**
 * An `AccountTable` item (docs/specs/03-backend.md section 3.1). Reads tolerate
 * every legacy shape: a string `createdTimestamp`, a missing `emailPreferences`,
 * mixed-case emails. Unknown attributes are dropped on read and never rewritten,
 * because updates name only the attributes they change.
 */
export const AccountSchema = z.object({
  id: z.string().min(1),
  username: z.string().catch(""),
  email: z
    .string()
    .transform((email) => email.trim().toLowerCase())
    .optional(),
  membershipType: z.string().catch("FREE").default("FREE"),
  createdTimestamp: StoredTimestampSchema,
  authenticationReferenceId: z.string().optional(),
  emailPreferences: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  preferences: z.record(z.string(), z.boolean()).optional(),
  linkedAt: z.number().optional(),
  migratedAt: z.number().optional(),
  /** When the "new home" email went to a migrated account (docs/specs/03-backend.md section 2.1 rule 4). */
  migrationNotifiedAt: z.number().optional(),
  termsAcceptedVersion: z.string().optional(),
  /** Set when a report's resolution suspends the account (docs/specs/09-admin-features.md section 3). */
  suspendedAt: z.number().optional(),
  suspendedBy: z.string().optional(),
});
export type Account = z.infer<typeof AccountSchema>;

/** Attributes services may change after creation. */
export type AccountChanges = Partial<
  Pick<
    Account,
    | "authenticationReferenceId"
    | "firstName"
    | "lastName"
    | "preferences"
    | "emailPreferences"
    | "linkedAt"
    | "migratedAt"
    | "migrationNotifiedAt"
    | "termsAcceptedVersion"
    | "membershipType"
    | "suspendedAt"
    | "suspendedBy"
  >
>;
