import type { Block, LetterContent, Run } from "../../models/letter";

const MAX_RUN = 5000;

const sameMarks = (a: Run, b: Run): boolean =>
  a.bold === b.bold &&
  a.italic === b.italic &&
  a.underline === b.underline &&
  a.strike === b.strike &&
  a.size === b.size &&
  a.color === b.color &&
  a.font === b.font;

/** Joins adjacent runs with the same marks, then splits any run past the 5,000 character limit. */
export function mergeRuns(runs: readonly Run[]): Run[] {
  const joined: Run[] = [];
  for (const run of runs) {
    const last = joined[joined.length - 1];
    if (last !== undefined && sameMarks(last, run))
      joined[joined.length - 1] = { ...last, text: last.text + run.text };
    else joined.push({ ...run });
  }
  return joined.flatMap((run) => {
    const parts: Run[] = [];
    for (let start = 0; start < run.text.length; start += MAX_RUN) {
      parts.push({ ...run, text: run.text.slice(start, start + MAX_RUN) });
    }
    return parts;
  });
}

/** A document with every block's runs merged: what a round trip returns. */
export function normalizeContent(content: LetterContent): LetterContent {
  return {
    version: 1,
    blocks: content.blocks.map((block): Block => {
      switch (block.type) {
        case "list":
          return { ...block, items: block.items.map(mergeRuns) };
        case "image":
          return block;
        default:
          return { ...block, runs: mergeRuns(block.runs) };
      }
    }),
  };
}
