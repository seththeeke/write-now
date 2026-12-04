import { describe, expect, it } from "vitest";
import { DEFAULT_INK, INK_PALETTE, InkKeySchema } from "../../../../src/models/api/inkPalette";
import {
  blockRuns,
  LetterContentSchema,
  MAX_IMAGES,
  textLength,
  type Block,
} from "../../../../src/models/api/letterContent";

const EVERY_BLOCK: Block[] = [
  { type: "heading", level: 1, align: "CENTER", runs: [{ text: "Dear Ada", size: "TITLE" }] },
  {
    type: "paragraph",
    align: "LEFT",
    runs: [
      { text: "Plain " },
      {
        text: "styled",
        bold: true,
        italic: true,
        underline: true,
        strike: true,
        color: "INK_BLUE",
      },
      { text: " in another hand", font: "Caveat", size: "LARGE" },
    ],
  },
  { type: "list", style: "BULLET", items: [[{ text: "one" }], [{ text: "two" }]] },
  { type: "list", style: "NUMBER", items: [[{ text: "first" }]] },
  { type: "image", attachmentId: "att-1", alt: "A lake", size: "MEDIUM" },
  { type: "closing", runs: [{ text: "Love, Grace" }] },
];

describe("letter content", () => {
  it("accepts every node and mark", () => {
    const content = { version: 1, blocks: EVERY_BLOCK };
    expect(LetterContentSchema.parse(content)).toEqual(content);
  });

  it("rejects unknown nodes, marks, inks, versions and empty documents", () => {
    const bad = [
      { version: 1, blocks: [{ type: "table", rows: [] }] },
      {
        version: 1,
        blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x", glow: true }] }],
      },
      {
        version: 1,
        blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x", color: "PINK" }] }],
      },
      { version: 1, blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "" }] }] },
      { version: 2, blocks: EVERY_BLOCK },
      { version: 1, blocks: [] },
      { version: 1, blocks: EVERY_BLOCK, html: "<p>x</p>" },
    ];
    for (const content of bad) expect(LetterContentSchema.safeParse(content).success).toBe(false);
  });

  it("limits text to 100,000 characters and images to 20", () => {
    const long = Array.from({ length: 21 }, () => ({
      type: "paragraph" as const,
      align: "LEFT" as const,
      runs: [{ text: "x".repeat(5000) }],
    }));
    const tooLong = LetterContentSchema.safeParse({ version: 1, blocks: long });
    expect(tooLong.error?.issues[0]?.message).toBe("A letter holds at most 100000 characters.");
    const images = Array.from({ length: MAX_IMAGES + 1 }, (_, i) => ({
      type: "image" as const,
      attachmentId: `a${String(i)}`,
      alt: "",
      size: "SMALL" as const,
    }));
    const tooMany = LetterContentSchema.safeParse({ version: 1, blocks: images });
    expect(tooMany.error?.issues[0]?.message).toBe("A letter holds at most 20 images.");
  });

  it("counts text across every block", () => {
    expect(EVERY_BLOCK.flatMap(blockRuns).map((run) => run.text)).toContain("first");
    expect(textLength(EVERY_BLOCK)).toBe(
      "Dear AdaPlain styled in another handonetwofirstLove, Grace".length,
    );
  });
});

describe("ink palette", () => {
  const luminance = (hex: string): number => {
    const [r, g, b] = [1, 3, 5]
      .map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
  };

  it("maps every ink to a color reaching 4.5:1 on paper", () => {
    const paper = luminance("#F7F3E8");
    for (const key of InkKeySchema.options) {
      const ink = luminance(INK_PALETTE[key]);
      expect((paper + 0.05) / (ink + 0.05), key).toBeGreaterThanOrEqual(4.5);
    }
    expect(INK_PALETTE[DEFAULT_INK]).toBe("#1A1A1A");
  });
});
