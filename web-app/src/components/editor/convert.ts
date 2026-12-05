import type { JSONContent } from "@tiptap/core";
import { mergeRuns } from "./runs";
import {
  InkKeySchema,
  type Align,
  type Block,
  type LetterContent,
  type Run,
  type RunSize,
} from "../../models/letter";

/*
 * LetterContent to the editor's document and back (docs/specs/04-web-app.md
 * section 2.5 rule 2). The only change a round trip makes is joining adjacent
 * runs with the same marks, which ProseMirror does to text, so `normalizeContent`
 * in runs.ts states what lossless means.
 */

const TO_ALIGN: Record<Align, string> = { LEFT: "left", CENTER: "center", RIGHT: "right" };
const fromAlign = (value: unknown): Align =>
  value === "center" ? "CENTER" : value === "right" ? "RIGHT" : "LEFT";
const SIZES: readonly string[] = ["SMALL", "NORMAL", "LARGE", "TITLE"];

function runNode(run: Run): JSONContent {
  const marks: JSONContent["marks"] = [];
  if (run.bold === true) marks.push({ type: "bold" });
  if (run.italic === true) marks.push({ type: "italic" });
  if (run.underline === true) marks.push({ type: "underline" });
  if (run.strike === true) marks.push({ type: "strike" });
  if (run.size !== undefined || run.color !== undefined || run.font !== undefined) {
    marks.push({
      type: "textStyle",
      attrs: { size: run.size ?? null, color: run.color ?? null, font: run.font ?? null },
    });
  }
  return { type: "text", text: run.text, ...(marks.length > 0 ? { marks } : {}) };
}

const inline = (runs: readonly Run[]): JSONContent[] =>
  runs.filter((run) => run.text.length > 0).map(runNode);

/** The editor document for a letter. */
export function toEditorDoc(content: LetterContent): JSONContent {
  return {
    type: "doc",
    content: content.blocks.map((block): JSONContent => {
      switch (block.type) {
        case "paragraph":
          return {
            type: "paragraph",
            attrs: { textAlign: TO_ALIGN[block.align] },
            content: inline(block.runs),
          };
        case "heading":
          return {
            type: "heading",
            attrs: { level: block.level, textAlign: TO_ALIGN[block.align] },
            content: inline(block.runs),
          };
        case "list":
          return {
            type: block.style === "BULLET" ? "bulletList" : "orderedList",
            content: block.items.map((runs) => ({
              type: "listItem",
              content: [{ type: "paragraph", attrs: { textAlign: "left" }, content: inline(runs) }],
            })),
          };
        case "closing":
          return { type: "closing", content: inline(block.runs) };
        case "image":
          return {
            type: "letterImage",
            attrs: { attachmentId: block.attachmentId, alt: block.alt, size: block.size },
          };
      }
    }),
  };
}

function textRun(node: JSONContent): Run | undefined {
  if (node.type !== "text" || node.text === undefined || node.text.length === 0) return undefined;
  const run: Run = { text: node.text };
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") run.bold = true;
    else if (mark.type === "italic") run.italic = true;
    else if (mark.type === "underline") run.underline = true;
    else if (mark.type === "strike") run.strike = true;
    else if (mark.type === "textStyle") {
      const { size, color, font } = mark.attrs ?? {};
      if (typeof size === "string" && SIZES.includes(size)) run.size = size as RunSize;
      const ink = InkKeySchema.safeParse(color);
      if (ink.success) run.color = ink.data;
      if (typeof font === "string" && font.length > 0) run.font = font;
    }
  }
  return run;
}

const runsOf = (node: JSONContent): Run[] =>
  mergeRuns((node.content ?? []).flatMap((child) => textRun(child) ?? []));

/** Every paragraph of a list item, nested lists included, as items in order. */
function listItems(list: JSONContent): Run[][] {
  return (list.content ?? []).flatMap((item) =>
    (item.content ?? []).flatMap((child) =>
      child.type === "bulletList" || child.type === "orderedList"
        ? listItems(child)
        : [runsOf(child)],
    ),
  );
}

/** The letter for an editor document; it always has at least one block. */
export function fromEditorDoc(doc: JSONContent): LetterContent {
  const blocks = (doc.content ?? []).flatMap((node): Block[] => {
    switch (node.type) {
      case "paragraph":
        return [
          { type: "paragraph", align: fromAlign(node.attrs?.["textAlign"]), runs: runsOf(node) },
        ];
      case "heading":
        return [
          {
            type: "heading",
            level: node.attrs?.["level"] === 2 ? 2 : 1,
            align: fromAlign(node.attrs?.["textAlign"]),
            runs: runsOf(node),
          },
        ];
      case "bulletList":
      case "orderedList": {
        const items = listItems(node).slice(0, 100);
        return items.length === 0
          ? []
          : [{ type: "list", style: node.type === "bulletList" ? "BULLET" : "NUMBER", items }];
      }
      case "closing":
        return [{ type: "closing", runs: runsOf(node) }];
      case "letterImage": {
        const attrs: Record<string, unknown> = node.attrs ?? {};
        const attachmentId = typeof attrs["attachmentId"] === "string" ? attrs["attachmentId"] : "";
        const size = attrs["size"];
        return attachmentId.length === 0
          ? []
          : [
              {
                type: "image",
                attachmentId,
                alt: (typeof attrs["alt"] === "string" ? attrs["alt"] : "").slice(0, 200),
                size: size === "SMALL" || size === "FULL" ? size : "MEDIUM",
              },
            ];
      }
      default:
        return [];
    }
  });
  return {
    version: 1,
    blocks: blocks.length > 0 ? blocks : [{ type: "paragraph", align: "LEFT", runs: [] }],
  };
}
