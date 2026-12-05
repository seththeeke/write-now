import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import type { ReactNode, Ref } from "react";
import type { Font } from "../../models/editor";
import { INK_PALETTE, InkKeySchema, type RunSize } from "../../models/letter";
import { cx } from "../ui/classes";
import { setInk, setRunFont, setRunSize, toggleClosing } from "./commands";
import { INK_NAMES, SELECT, ToolButton } from "./ToolButton";

export interface EditorToolbarProps {
  editor: Editor;
  fonts: readonly Font[];
  fontSelect: Ref<HTMLSelectElement>;
  onInsertPhoto: () => void;
}

/** Formatting for the selection (docs/specs/04-web-app.md section 2.5 rule 3). */
export function EditorToolbar({
  editor,
  fonts,
  fontSelect,
  onInsertPhoto,
}: EditorToolbarProps): ReactNode {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const style = current.getAttributes("textStyle");
      return {
        bold: current.isActive("bold"),
        italic: current.isActive("italic"),
        underline: current.isActive("underline"),
        strike: current.isActive("strike"),
        left: current.isActive({ textAlign: "left" }),
        center: current.isActive({ textAlign: "center" }),
        right: current.isActive({ textAlign: "right" }),
        bullet: current.isActive("bulletList"),
        number: current.isActive("orderedList"),
        closing: current.isActive("closing"),
        size: typeof style["size"] === "string" ? style["size"] : "NORMAL",
        ink: typeof style["color"] === "string" ? style["color"] : "INK_BLACK",
        font: typeof style["font"] === "string" ? style["font"] : "",
        canUndo: current.can().undo(),
        canRedo: current.can().redo(),
      };
    },
  });
  const chain = () => editor.chain().focus();
  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="flex flex-wrap items-center gap-1 rounded-2xl bg-white p-2 shadow-sm"
    >
      <ToolButton
        label="Bold"
        glyph={<b>B</b>}
        pressed={state.bold}
        onClick={() => chain().toggleBold().run()}
      />
      <ToolButton
        label="Italic"
        glyph={<i>I</i>}
        pressed={state.italic}
        onClick={() => chain().toggleItalic().run()}
      />
      <ToolButton
        label="Underline"
        glyph={<u>U</u>}
        pressed={state.underline}
        onClick={() => chain().toggleUnderline().run()}
      />
      <ToolButton
        label="Strikethrough"
        glyph={<s>S</s>}
        pressed={state.strike}
        onClick={() => chain().toggleStrike().run()}
      />
      <select
        aria-label="Text size"
        className={SELECT}
        value={state.size}
        onChange={(event) => {
          setRunSize(editor, event.target.value as RunSize);
        }}
      >
        <option value="SMALL">Small</option>
        <option value="NORMAL">Normal</option>
        <option value="LARGE">Large</option>
        <option value="TITLE">Title</option>
      </select>
      <ToolButton
        label="Align left"
        glyph="⇤"
        pressed={state.left}
        onClick={() => chain().setTextAlign("left").run()}
      />
      <ToolButton
        label="Align center"
        glyph="↔"
        pressed={state.center}
        onClick={() => chain().setTextAlign("center").run()}
      />
      <ToolButton
        label="Align right"
        glyph="⇥"
        pressed={state.right}
        onClick={() => chain().setTextAlign("right").run()}
      />
      <ToolButton
        label="Bulleted list"
        glyph="•"
        pressed={state.bullet}
        onClick={() => chain().toggleBulletList().run()}
      />
      <ToolButton
        label="Numbered list"
        glyph="1."
        pressed={state.number}
        onClick={() => chain().toggleOrderedList().run()}
      />
      <ToolButton
        label="Closing"
        glyph="Closing"
        pressed={state.closing}
        onClick={() => {
          toggleClosing(editor);
        }}
      />
      <select
        aria-label="Ink color"
        className={SELECT}
        value={state.ink}
        style={{ color: INK_PALETTE[InkKeySchema.catch("INK_BLACK").parse(state.ink)] }}
        onChange={(event) => {
          setInk(editor, InkKeySchema.parse(event.target.value));
        }}
      >
        {InkKeySchema.options.map((ink) => (
          <option key={ink} value={ink}>
            {INK_NAMES[ink]}
          </option>
        ))}
      </select>
      <select
        ref={fontSelect}
        aria-label="Font for the selection"
        className={cx(SELECT, "max-w-40")}
        value={state.font}
        onChange={(event) => {
          setRunFont(editor, event.target.value === "" ? null : event.target.value);
        }}
      >
        <option value="">Letter font</option>
        {fonts.map((font) => (
          <option key={font.family} value={font.family}>
            {font.family}
          </option>
        ))}
      </select>
      <ToolButton label="Insert photo" glyph="Photo" onClick={onInsertPhoto} />
      <ToolButton
        label="Undo"
        glyph="↶"
        disabled={!state.canUndo}
        onClick={() => chain().undo().run()}
      />
      <ToolButton
        label="Redo"
        glyph="↷"
        disabled={!state.canRedo}
        onClick={() => chain().redo().run()}
      />
    </div>
  );
}
