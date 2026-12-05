import { blockRuns, type LetterContent } from "../../models/api/letterContent";
import type { LetterItem } from "../../models/letter";

export const PREVIEW_LENGTH = 200;

/**
 * Content for a legacy letter that has only `body` (docs/specs/03-backend.md
 * section 2.2 rule 4): one paragraph per blank-line-separated block, with the
 * block's own line breaks kept in its text.
 */
export function contentFromBody(body: string): LetterContent {
  const blocks = body
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim().length > 0)
    .flatMap((block) => {
      const chunks = block.match(/[\s\S]{1,5000}/g) ?? [];
      return [
        {
          type: "paragraph" as const,
          align: "LEFT" as const,
          runs: chunks.map((text) => ({ text })),
        },
      ];
    });
  return {
    version: 1,
    blocks: blocks.length > 0 ? blocks : [{ type: "paragraph", align: "LEFT", runs: [] }],
  };
}

/** The letter's content: stored, or derived from its legacy body. */
export const contentOf = (letter: Pick<LetterItem, "content" | "body">): LetterContent =>
  letter.content ?? contentFromBody(letter.body ?? "");

/** The plain text of content, blocks separated by blank lines. */
export const plainText = (content: LetterContent): string =>
  content.blocks
    .map((block) =>
      blockRuns(block)
        .map((run) => run.text)
        .join(""),
    )
    .filter((text) => text.length > 0)
    .join("\n\n");

/** The first 200 characters of a letter's text, for lists and inboxes (section 2.2 rule 5). */
export function previewOf(letter: Pick<LetterItem, "preview" | "content" | "body">): string {
  if (letter.preview !== undefined) return letter.preview;
  const text = letter.content === undefined ? (letter.body ?? "") : plainText(letter.content);
  return text.slice(0, PREVIEW_LENGTH);
}

/**
 * The catalog key of a letter's stationery: stored, or the path after
 * `stationary/` in a legacy `stationaryId` URL (section 2.4 rule 5).
 */
export function stationeryKeyOf(
  letter: Pick<LetterItem, "stationeryKey" | "stationaryId">,
): string | undefined {
  if (letter.stationeryKey !== undefined) return letter.stationeryKey;
  const url = letter.stationaryId;
  if (url === undefined) return undefined;
  const index = url.indexOf("stationary/");
  return index === -1
    ? undefined
    : decodeURIComponent(url.slice(index + "stationary/".length).split("?")[0] ?? "");
}
