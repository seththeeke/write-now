import { Extension, type Editor } from "@tiptap/core";
import { InkKeySchema, type InkKey, type RunSize } from "../../models/letter";

/** Editor actions the toolbar and the shortcuts share. */

export function setRunSize(editor: Editor, size: RunSize): void {
  const chain = editor.chain().focus();
  if (size === "NORMAL") chain.setMark("textStyle", { size: null }).removeEmptyTextStyle().run();
  else chain.setMark("textStyle", { size }).run();
}

export function setInk(editor: Editor, ink: InkKey | null): void {
  const chain = editor.chain().focus();
  if (ink === null || ink === "INK_BLACK")
    chain.setMark("textStyle", { color: null }).removeEmptyTextStyle().run();
  else chain.setMark("textStyle", { color: ink }).run();
}

export function setRunFont(editor: Editor, font: string | null): void {
  const chain = editor.chain().focus();
  if (font === null) chain.setMark("textStyle", { font: null }).removeEmptyTextStyle().run();
  else chain.setMark("textStyle", { font }).run();
}

export function toggleClosing(editor: Editor): void {
  editor
    .chain()
    .focus()
    .setNode(editor.isActive("closing") ? "paragraph" : "closing")
    .run();
}

/** The next ink after the selection's, so one shortcut walks the palette. */
export function cycleInk(editor: Editor): void {
  const inks = InkKeySchema.options;
  const current = InkKeySchema.safeParse(editor.getAttributes("textStyle")["color"]);
  const index = current.success ? inks.indexOf(current.data) : 0;
  setInk(editor, inks[(index + 1) % inks.length] ?? null);
}

/** Events the editor's shortcuts raise on the document for actions outside the editor. */
export const EDITOR_EVENTS = {
  insertPhoto: "letter-editor:insert-photo",
  focusFont: "letter-editor:focus-font",
  help: "letter-editor:help",
} as const;

const SIZE_KEYS: Readonly<Record<string, RunSize>> = {
  "1": "SMALL",
  "2": "NORMAL",
  "3": "LARGE",
  "4": "TITLE",
};

/** Shortcuts for the actions ProseMirror and the starter kit do not bind themselves. */
export const LetterShortcuts = Extension.create({
  name: "letterShortcuts",
  addKeyboardShortcuts() {
    const run = (action: () => void) => () => {
      action();
      return true;
    };
    const raise = (name: string) =>
      run(() => {
        document.dispatchEvent(new CustomEvent(name));
      });
    return {
      ...Object.fromEntries(
        Object.entries(SIZE_KEYS).map(([key, size]) => [
          `Mod-Alt-${key}`,
          run(() => {
            setRunSize(this.editor, size);
          }),
        ]),
      ),
      "Mod-Alt-c": run(() => {
        toggleClosing(this.editor);
      }),
      "Mod-Alt-k": run(() => {
        cycleInk(this.editor);
      }),
      "Mod-Alt-f": raise(EDITOR_EVENTS.focusFont),
      "Mod-Alt-p": raise(EDITOR_EVENTS.insertPhoto),
      "Mod-/": raise(EDITOR_EVENTS.help),
    };
  },
});

/** Every action's shortcut, for the help dialog; Mod is Cmd on a Mac and Ctrl elsewhere. */
export const SHORTCUTS: readonly { action: string; keys: string }[] = [
  { action: "Bold", keys: "Mod+B" },
  { action: "Italic", keys: "Mod+I" },
  { action: "Underline", keys: "Mod+U" },
  { action: "Strikethrough", keys: "Mod+Shift+S" },
  { action: "Small, normal, large and title text", keys: "Mod+Alt+1 to 4" },
  { action: "Align left, center, right", keys: "Mod+Shift+L, E, R" },
  { action: "Bulleted list", keys: "Mod+Shift+8" },
  { action: "Numbered list", keys: "Mod+Shift+7" },
  { action: "Closing block", keys: "Mod+Alt+C" },
  { action: "Next ink color", keys: "Mod+Alt+K" },
  { action: "Choose a font for the selection", keys: "Mod+Alt+F" },
  { action: "Insert a photo", keys: "Mod+Alt+P" },
  { action: "Undo", keys: "Mod+Z" },
  { action: "Redo", keys: "Mod+Shift+Z" },
  { action: "Distraction-free mode", keys: "Ctrl+Shift+F" },
  { action: "Keyboard shortcuts", keys: "Mod+/" },
];
