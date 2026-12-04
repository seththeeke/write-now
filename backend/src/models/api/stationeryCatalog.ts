import { z } from "zod";

/** One stationery design (docs/specs/03-backend.md section 2.4). */
export const StationerySchema = z.object({
  id: z.string().min(1),
  /** Path under `stationary/` in the stationery bucket, kept from the legacy catalog. */
  key: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  tier: z.enum(["FREE", "PREMIUM"]),
  orientation: z.enum(["PORTRAIT", "LANDSCAPE"]),
  sortOrder: z.number().int(),
  /** `/stationery/<key>`, served by the stage's CloudFront. */
  imagePath: z.string().startsWith("/stationery/"),
});
export type Stationery = z.infer<typeof StationerySchema>;

/** `GET /v1/stationery`: the catalog grouped by category, each in `sortOrder`. */
export const StationeryCatalogResponseSchema = z.object({
  categories: z.array(
    z.object({
      category: z.string().min(1),
      items: z.array(StationerySchema),
    }),
  ),
});
export type StationeryCatalogResponse = z.infer<typeof StationeryCatalogResponseSchema>;
