import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it } from "vitest";
import { fromEditorDoc, toEditorDoc } from "../../../../src/components/editor/convert";
import { letterExtensions } from "../../../../src/components/editor/extensions";
import { mergeRuns, normalizeContent } from "../../../../src/components/editor/runs";
import { LetterContentSchema, type LetterContent } from "../../../../src/models/letter";

/* Every node, mark, alignment, size and ink the model allows. */
const EVERYTHING: LetterContent = {
  version: 1,
  blocks: [
    { type: "heading", level: 1, align: "CENTER", runs: [{ text: "Dear Ada", size: "TITLE" }] },
    { type: "heading", level: 2, align: "RIGHT", runs: [{ text: "A subtitle" }] },
    {
      type: "paragraph",
      align: "LEFT",
      runs: [
        { text: "Plain " },
        { text: "bold", bold: true },
        { text: " italic", italic: true },
        { text: " under", underline: true },
        { text: " struck", strike: true },
        { text: " small", size: "SMALL" },
        { text: " normal", size: "NORMAL" },
        { text: " large", size: "LARGE", color: "INK_BLUE" },
        {
          text: " every",
          bold: true,
          italic: true,
          underline: true,
          strike: true,
          color: "INK_RED",
          font: "Caveat",
        },
      ],
    },
    { type: "paragraph", align: "CENTER", runs: [] },
    {
      type: "list",
      style: "BULLET",
      items: [[{ text: "One" }], [{ text: "Two", italic: true }], []],
    },
    { type: "list", style: "NUMBER", items: [[{ text: "First", color: "INK_GREEN" }]] },
    { type: "image", attachmentId: "u1", alt: "Our garden", size: "FULL" },
    { type: "image", attachmentId: "u2", alt: "", size: "SMALL" },
    { type: "closing", runs: [{ text: "With love, " }, { text: "Sam", font: "Dancing Script" }] },
  ],
};

let editor: Editor | undefined;
afterEach(() => {
  editor?.destroy();
  editor = undefined;
});

const headless = (content?: LetterContent): Editor => {
  editor = new Editor({
    extensions: letterExtensions({
      imageUrl: (id) => (id === "u1" ? "https://img/u1" : undefined),
    }),
    ...(content === undefined ? {} : { content: toEditorDoc(content) }),
  });
  return editor;
};

describe("LetterContent conversion", () => {
  it("round-trips every node and mark without loss", () => {
    expect(fromEditorDoc(toEditorDoc(EVERYTHING))).toEqual(EVERYTHING);
  });

  it("round-trips through a live editor without loss", () => {
    const live = headless(EVERYTHING);
    const back = fromEditorDoc(live.getJSON());
    expect(LetterContentSchema.parse(back)).toEqual(normalizeContent(EVERYTHING));
    expect(live.getHTML()).toContain('src="https://img/u1"');
  });

  it("joins adjacent runs with the same marks and splits runs over 5,000 characters", () => {
    expect(mergeRuns([{ text: "a" }, { text: "b" }, { text: "c", bold: true }])).toEqual([
      { text: "ab" },
      { text: "c", bold: true },
    ]);
    const long = mergeRuns([{ text: "x".repeat(6000) }]);
    expect(long.map((run) => run.text.length)).toEqual([5000, 1000]);
    expect(
      normalizeContent({
        version: 1,
        blocks: [{ type: "list", style: "BULLET", items: [[{ text: "a" }, { text: "b" }]] }],
      }).blocks[0],
    ).toEqual({ type: "list", style: "BULLET", items: [[{ text: "ab" }]] });
  });

  it("reduces pasted HTML to the letter schema", () => {
    const live = headless();
    live.commands.setContent(
      [
        "<h3>Deep heading</h3>",
        '<p style="color: hotpink"><a href="https://x">link</a> and <code>code</code></p>',
        "<blockquote><p>quoted</p></blockquote>",
        "<table><tr><td>cell</td></tr></table>",
        '<img src="https://tracker/pixel.gif">',
        "<ul><li><p>outer</p><ul><li><p>nested</p></li></ul></li></ul>",
        '<p><span style="color: #5B2A86" data-ink="INK_PURPLE" data-size="HUGE" data-font="Caveat">styled</span></p>',
        '<p data-closing="">Yours</p>',
      ].join(""),
    );
    const content = LetterContentSchema.parse(fromEditorDoc(live.getJSON()));
    const text = JSON.stringify(content);
    expect(text).not.toContain("hotpink");
    expect(text).not.toContain("tracker");
    expect(content.blocks.some((block) => block.type === "image")).toBe(false);
    expect(content.blocks).toContainEqual({
      type: "list",
      style: "BULLET",
      items: [[{ text: "outer" }], [{ text: "nested" }]],
    });
    expect(content.blocks).toContainEqual({
      type: "paragraph",
      align: "LEFT",
      runs: [{ text: "styled", color: "INK_PURPLE", font: "Caveat" }],
    });
    expect(content.blocks).toContainEqual({ type: "closing", runs: [{ text: "Yours" }] });
    expect(text).toContain("link and code");
  });

  it("gives an empty document one empty paragraph and drops empty lists and bare images", () => {
    expect(fromEditorDoc({ type: "doc" })).toEqual({
      version: 1,
      blocks: [{ type: "paragraph", align: "LEFT", runs: [] }],
    });
    expect(
      fromEditorDoc({
        type: "doc",
        content: [
          { type: "bulletList", content: [] },
          { type: "letterImage", attrs: { attachmentId: "" } },
          { type: "letterImage", attrs: { attachmentId: "u3", size: "WEIRD" } },
          { type: "heading", attrs: { level: 7 }, content: [{ type: "text", text: "" }] },
          { type: "mystery" },
        ],
      }).blocks,
    ).toEqual([
      { type: "image", attachmentId: "u3", alt: "", size: "MEDIUM" },
      { type: "heading", level: 1, align: "LEFT", runs: [] },
    ]);
  });
});
