import { z } from "zod";

/*
 * Domain events (docs/specs/03-backend.md section 2.6). They travel through SNS
 * and SQS, never through logs, because they carry email addresses and codes.
 */

const base = { eventId: z.string().min(1), occurredAt: z.number() };

export const LetterSharedEventSchema = z.object({
  type: z.literal("LetterShared"),
  ...base,
  letterId: z.string(),
  authorAccountId: z.string(),
  title: z.string(),
  url: z.string(),
  mode: z.enum(["LINK", "SECRET_CODE", "QR_CODE"]),
  visibility: z.enum(["PUBLIC", "PRIVATE"]),
  receiverEmail: z.string().optional(),
  letterCode: z.string().optional(),
  qrUrl: z.string().optional(),
  notifyReceiver: z.boolean(),
});

export const LetterOpenedEventSchema = z.object({
  type: z.literal("LetterOpened"),
  ...base,
  letterId: z.string(),
  authorAccountId: z.string(),
  title: z.string(),
  readerName: z.string(),
});

export const ReportFiledEventSchema = z.object({
  type: z.literal("ReportFiled"),
  ...base,
  reportId: z.string(),
  letterId: z.string(),
  reason: z.string(),
  details: z.string(),
});

export const AccountMigratedEventSchema = z.object({
  type: z.literal("AccountMigrated"),
  ...base,
  accountId: z.string(),
  email: z.string(),
});

export const DomainEventSchema = z.discriminatedUnion("type", [
  LetterSharedEventSchema,
  LetterOpenedEventSchema,
  ReportFiledEventSchema,
  AccountMigratedEventSchema,
]);
export type DomainEvent = z.infer<typeof DomainEventSchema>;
export type LetterSharedEvent = z.infer<typeof LetterSharedEventSchema>;
export type LetterOpenedEvent = z.infer<typeof LetterOpenedEventSchema>;
