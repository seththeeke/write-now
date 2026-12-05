import { z } from "zod";

/** `GET /v1/blocks`: the authors the caller blocked, named as letters name them. */
export const BlockListResponseSchema = z.object({
  blocks: z.array(z.object({ accountId: z.string(), name: z.string(), createdAt: z.number() })),
});
export type BlockListResponse = z.infer<typeof BlockListResponseSchema>;
