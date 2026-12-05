import { z } from "zod";

/** What the `migrateUsers` job returns to the cutover script: account ids only. */
export const MigrationReportSchema = z.object({
  linked: z.array(z.string()),
  notified: z.array(z.string()),
  skipped: z.number().int().nonnegative(),
});
export type MigrationReportResponse = z.infer<typeof MigrationReportSchema>;
