import type { LetterContent } from "../../models/api/letterContent";
import type { OcrLine } from "../ocr/ocr";

/** A vertical gap larger than this many line heights starts a new paragraph (section 2.11 rule 4). */
export const PARAGRAPH_GAP = 1.5;

/** Lines top to bottom become paragraphs, split on large gaps; lines within one keep their breaks. */
export function assemble(lines: readonly OcrLine[]): {
  content: LetterContent;
  confidence: number;
} {
  const sorted = [...lines]
    .filter((line) => line.text.trim().length > 0)
    .sort((a, b) => a.top - b.top);
  const lineHeight =
    sorted.reduce((sum, line) => sum + line.height, 0) / Math.max(sorted.length, 1);
  const paragraphs: string[][] = [];
  let previous: OcrLine | undefined;
  for (const line of sorted) {
    const gap = previous === undefined ? 0 : line.top - (previous.top + previous.height);
    const current = paragraphs[paragraphs.length - 1];
    if (current === undefined || gap > PARAGRAPH_GAP * lineHeight)
      paragraphs.push([line.text.trim()]);
    else current.push(line.text.trim());
    previous = line;
  }
  const confidence =
    sorted.reduce((sum, line) => sum + line.confidence, 0) / Math.max(sorted.length, 1);
  return {
    content: {
      version: 1,
      blocks: paragraphs.map((paragraph) => ({
        type: "paragraph",
        align: "LEFT",
        runs: [{ text: paragraph.join("\n") }],
      })),
    },
    confidence: Math.round(confidence * 10) / 10,
  };
}
