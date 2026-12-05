import { Extension, mergeAttributes, Node, type AnyExtension } from "@tiptap/core";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import StarterKit from "@tiptap/starter-kit";
import { fontFamilyCss } from "../../letter/fonts";
import { RUN_SIZES } from "../../letter/layout";
import { INK_PALETTE, InkKeySchema, type RunSize } from "../../models/letter";

/*
 * The editor schema (docs/specs/04-web-app.md section 2.5 rule 2): exactly the
 * nodes and marks of LetterContent. Anything else in pasted HTML has no rule to
 * parse it, so ProseMirror reduces it to text in these nodes.
 */

const SIZES: readonly RunSize[] = ["SMALL", "NORMAL", "LARGE", "TITLE"];
const isSize = (value: string | null): value is RunSize =>
  value !== null && (SIZES as readonly string[]).includes(value);

/** A run's size, ink and font, kept on the text style mark as data attributes only. */
export const RunStyle = Extension.create({
  name: "runStyle",
  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],
        attributes: {
          size: {
            default: null,
            parseHTML: (element) => {
              const value = element.getAttribute("data-size");
              return isSize(value) ? value : null;
            },
            renderHTML: (attributes) => {
              const size = attributes["size"] as RunSize | null;
              return size === null
                ? {}
                : { "data-size": size, style: `font-size: ${String(RUN_SIZES[size])}px` };
            },
          },
          color: {
            default: null,
            parseHTML: (element) => {
              const parsed = InkKeySchema.safeParse(element.getAttribute("data-ink"));
              return parsed.success ? parsed.data : null;
            },
            renderHTML: (attributes) => {
              const parsed = InkKeySchema.safeParse(attributes["color"]);
              return parsed.success
                ? { "data-ink": parsed.data, style: `color: ${INK_PALETTE[parsed.data]}` }
                : {};
            },
          },
          font: {
            default: null,
            parseHTML: (element) => element.getAttribute("data-font"),
            renderHTML: (attributes) => {
              const font = attributes["font"] as string | null;
              return font === null
                ? {}
                : { "data-font": font, style: `font-family: ${fontFamilyCss(font)}` };
            },
          },
        },
      },
    ];
  },
});

/** The closing block ("With love, Ada"), set apart from the body. */
export const Closing = Node.create({
  name: "closing",
  group: "block",
  content: "inline*",
  defining: true,
  /* Above the paragraph rule, which would otherwise take every p. */
  parseHTML: () => [{ tag: "p[data-closing]", priority: 60 }],
  renderHTML: ({ HTMLAttributes }) => [
    "p",
    mergeAttributes(HTMLAttributes, { "data-closing": "", class: "letter-closing" }),
    0,
  ],
});

export interface LetterImageOptions {
  /** The presigned URL of an upload, or a local preview while it uploads. */
  imageUrl: (attachmentId: string) => string | undefined;
}

/** A photo from an upload; only images this app wrote (with an attachment id) survive a paste. */
export const LetterImage = Node.create<LetterImageOptions>({
  name: "letterImage",
  group: "block",
  atom: true,
  draggable: true,
  addOptions: () => ({ imageUrl: () => undefined }),
  addAttributes: () => ({
    attachmentId: {
      default: "",
      parseHTML: (element) => element.getAttribute("data-attachment-id"),
    },
    alt: { default: "", parseHTML: (element) => element.getAttribute("alt") ?? "" },
    size: {
      default: "MEDIUM",
      parseHTML: (element) => {
        const value = element.getAttribute("data-size");
        return value === "SMALL" || value === "FULL" ? value : "MEDIUM";
      },
    },
  }),
  parseHTML: () => [{ tag: "img[data-attachment-id]" }],
  renderHTML({ node }) {
    const attachmentId = String(node.attrs["attachmentId"]);
    const src = this.options.imageUrl(attachmentId);
    return [
      "img",
      {
        "data-attachment-id": attachmentId,
        "data-size": String(node.attrs["size"]),
        alt: String(node.attrs["alt"]),
        class: `letter-image letter-image-${String(node.attrs["size"]).toLowerCase()}`,
        ...(src === undefined ? {} : { src }),
      },
    ];
  },
});

/** Every extension the letter editor runs with. */
export function letterExtensions(options: Partial<LetterImageOptions> = {}): AnyExtension[] {
  return [
    StarterKit.configure({
      blockquote: false,
      code: false,
      codeBlock: false,
      hardBreak: false,
      horizontalRule: false,
      link: false,
      /* It would save an empty paragraph after a closing or a photo at the end. */
      trailingNode: false,
      heading: { levels: [1, 2] },
    }),
    TextAlign.configure({
      types: ["heading", "paragraph"],
      alignments: ["left", "center", "right"],
    }),
    TextStyle,
    RunStyle,
    Closing,
    LetterImage.configure(options),
  ];
}
