import { z } from "zod";

/**
 * One received letter (docs/specs/03-backend.md section 2.12). A locked letter
 * carries its author and title and no preview until its code is entered.
 */
export const InboxItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  authorAccountId: z.string(),
  authorName: z.string(),
  preview: z.string().optional(),
  fontFamily: z.string(),
  stationeryKey: z.string().optional(),
  sentTimestamp: z.number(),
  locked: z.boolean(),
});
export type InboxItem = z.infer<typeof InboxItemSchema>;

/** `GET /v1/inbox`: 50 per page, newest first. */
export const InboxResponseSchema = z.object({
  letters: z.array(InboxItemSchema),
  cursor: z.string().optional(),
});
export type InboxResponse = z.infer<typeof InboxResponseSchema>;
