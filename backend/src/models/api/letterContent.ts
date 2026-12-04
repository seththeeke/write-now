import { z } from "zod";
import { InkKeySchema } from "./inkPalette";

/**
 * The letter document both clients render (docs/specs/03-backend.md section 2.3),
 * version 1. Unknown nodes, marks and ink keys fail validation, so no client
 * ever stores HTML.
 */

export const MAX_TEXT_CHARACTERS = 100_000;
export const MAX_IMAGES = 20;

export const AlignSchema = z.enum(["LEFT", "CENTER", "RIGHT"]);
export type Align = z.infer<typeof AlignSchema>;

export const RunSizeSchema = z.enum(["SMALL", "NORMAL", "LARGE", "TITLE"]);
export type RunSize = z.infer<typeof RunSizeSchema>;

export const RunSchema = z.strictObject({
  text: z.string().min(1).max(5000),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  strike: z.boolean().optional(),
  size: RunSizeSchema.optional(),
  color: InkKeySchema.optional(),
  /** A family from the font catalog, overriding the letter's font. */
  font: z.string().min(1).max(64).optional(),
});
export type Run = z.infer<typeof RunSchema>;

const Runs = z.array(RunSchema).max(1000);

export const ParagraphSchema = z.strictObject({
  type: z.literal("paragraph"),
  align: AlignSchema,
  runs: Runs,
});

export const HeadingSchema = z.strictObject({
  type: z.literal("heading"),
  level: z.union([z.literal(1), z.literal(2)]),
  align: AlignSchema,
  runs: Runs,
});

export const ListSchema = z.strictObject({
  type: z.literal("list"),
  style: z.enum(["BULLET", "NUMBER"]),
  items: z.array(Runs).min(1).max(100),
});

export const ClosingSchema = z.strictObject({
  type: z.literal("closing"),
  runs: Runs,
});

export const ImageSchema = z.strictObject({
  type: z.literal("image"),
  attachmentId: z.string().min(1).max(64),
  alt: z.string().max(200),
  size: z.enum(["SMALL", "MEDIUM", "FULL"]),
});

export const BlockSchema = z.discriminatedUnion("type", [
  ParagraphSchema,
  HeadingSchema,
  ListSchema,
  ClosingSchema,
  ImageSchema,
]);
export type Block = z.infer<typeof BlockSchema>;
export type Paragraph = z.infer<typeof ParagraphSchema>;
export type Heading = z.infer<typeof HeadingSchema>;
export type List = z.infer<typeof ListSchema>;
export type Closing = z.infer<typeof ClosingSchema>;
export type Image = z.infer<typeof ImageSchema>;

/** Every run of a block, in order. */
export function blockRuns(block: Block): Run[] {
  switch (block.type) {
    case "list":
      return block.items.flat();
    case "image":
      return [];
    default:
      return block.runs;
  }
}

/** The number of text characters in a document. */
export const textLength = (blocks: readonly Block[]): number =>
  blocks.flatMap(blockRuns).reduce((sum, run) => sum + run.text.length, 0);

export const LetterContentSchema = z
  .strictObject({
    version: z.literal(1),
    blocks: z.array(BlockSchema).min(1).max(500),
  })
  .superRefine((content, context) => {
    if (textLength(content.blocks) > MAX_TEXT_CHARACTERS) {
      context.addIssue({
        code: "custom",
        message: `A letter holds at most ${String(MAX_TEXT_CHARACTERS)} characters.`,
        path: ["blocks"],
      });
    }
    if (content.blocks.filter((block) => block.type === "image").length > MAX_IMAGES) {
      context.addIssue({
        code: "custom",
        message: `A letter holds at most ${String(MAX_IMAGES)} images.`,
        path: ["blocks"],
      });
    }
  });
export type LetterContent = z.infer<typeof LetterContentSchema>;
