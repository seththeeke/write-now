import { z } from "zod";
import { LetterContentSchema } from "./api/letterContent";
import { StoredTimestampSchema } from "./timestamps";

/**
 * Legacy `notifyReceiver` holds `true`, the string `"true"`, and on two items the
 * text of a JavaScript function (docs/legacy/README.md section 2.3); only a true
 * value counts.
 */
export const LegacyFlagSchema = z
  .unknown()
  .transform((value) => value === true || value === "true");

/**
 * A `DocumentTable` item (docs/specs/03-backend.md section 3.1): every legacy
 * attribute keeps its name and type, and the new ones are optional, so all 78
 * legacy items load unchanged. A malformed `content` map reads as absent, and the
 * letter then renders from `body`.
 */
export const LetterItemSchema = z.object({
  id: z.string().min(1),
  accountId: z.string().min(1),
  authorizationReferenceId: z.string().optional(),
  title: z.string().catch("").default(""),
  body: z.string().optional(),
  fontFamily: z.string().optional(),
  stationaryId: z.string().optional(),
  type: z.string().optional(),
  authorization: z.enum(["PUBLIC", "PRIVATE"]).catch("PRIVATE").default("PRIVATE"),
  createdTimestamp: StoredTimestampSchema,
  lastModifiedTimestamp: StoredTimestampSchema,
  sentTimestamp: z.number().optional(),
  receiverEmail: z
    .string()
    .transform((email) => email.trim().toLowerCase())
    .optional(),
  shareType: z.string().optional(),
  letterCode: z.string().optional(),
  lockStatus: z.string().optional(),
  imageUrl: z.string().optional(),
  notifyReceiver: LegacyFlagSchema.optional(),
  content: LetterContentSchema.optional().catch(undefined),
  contentVersion: z.number().optional(),
  preview: z.string().optional(),
  revision: z.number().int().nonnegative().catch(0).default(0),
  stationeryKey: z.string().optional(),
  folderId: z.string().optional(),
  shareEventId: z.string().optional(),
  qrPath: z.string().optional(),
  openCount: z.number().optional(),
  moderationStatus: z.string().optional(),
  importUploadId: z.string().optional(),
});
export type LetterItem = z.infer<typeof LetterItemSchema>;

/** A letter as `ReceiverEmailIndex` projects it: the inbox fields, without the timestamps of editing. */
export const InboxLetterSchema = LetterItemSchema.partial({
  createdTimestamp: true,
  lastModifiedTimestamp: true,
}).required({ sentTimestamp: true });
export type InboxLetter = z.infer<typeof InboxLetterSchema>;

/** Attributes an update may set; `undefined` removes the attribute. */
export type LetterChanges = {
  [K in keyof Omit<LetterItem, "id" | "accountId" | "revision">]?: LetterItem[K] | undefined;
};
