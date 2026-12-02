import { z } from "zod";

/** Every API error body (docs/standards/coding-conventions.md section 3.4). */
export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.string().regex(/^[A-Z_]+$/),
    message: z.string(),
    details: z.record(z.string(), z.unknown()),
  }),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
