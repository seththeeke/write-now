import { z } from "zod";

/** One letter font (docs/specs/03-backend.md section 2.4 rule 4). */
export const FontSchema = z.object({
  family: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  category: z.enum(["HANDWRITING", "SCRIPT", "DISPLAY", "SERIF", "SANS"]),
  file: z.string().startsWith("/fonts/"),
});
export type Font = z.infer<typeof FontSchema>;

/** `GET /v1/fonts`: every family, by name. */
export const FontCatalogResponseSchema = z.object({ fonts: z.array(FontSchema) });
export type FontCatalogResponse = z.infer<typeof FontCatalogResponseSchema>;
