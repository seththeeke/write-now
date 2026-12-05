import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cycleInk,
  EDITOR_EVENTS,
  LetterShortcuts,
  setInk,
  setRunFont,
} from "../../../../src/components/editor/commands";
import { letterExtensions } from "../../../../src/components/editor/extensions";

let editor: Editor | undefined;
afterEach(() => {
  editor?.destroy();
});

function make(html = "<p>Hello</p>"): Editor {
  editor = new Editor({ extensions: [...letterExtensions(), LetterShortcuts], content: html });
  editor.commands.selectAll();
  return editor;
}

const style = (current: Editor) => current.getAttributes("textStyle");

describe("editor commands and shortcuts", () => {
  it("sets sizes, closing and inks from shortcuts", () => {
    const current = make();
    current.commands.keyboardShortcut("Mod-Alt-4");
    expect(style(current)["size"]).toBe("TITLE");
    current.commands.keyboardShortcut("Mod-Alt-2");
    expect(style(current)["size"]).toBeUndefined();
    current.commands.keyboardShortcut("Mod-Alt-k");
    expect(style(current)["color"]).toBe("INK_BLUE");
    cycleInk(current);
    expect(style(current)["color"]).toBe("INK_NAVY");
    setInk(current, null);
    expect(style(current)["color"]).toBeUndefined();
    setRunFont(current, "Caveat");
    expect(style(current)["font"]).toBe("Caveat");
    setRunFont(current, null);
    current.commands.keyboardShortcut("Mod-Alt-c");
    expect(current.isActive("closing")).toBe(true);
    current.commands.keyboardShortcut("Mod-Alt-c");
    expect(current.isActive("paragraph")).toBe(true);
  });

  it("raises events for actions outside the editor", () => {
    const current = make();
    for (const [keys, name] of [
      ["Mod-Alt-p", EDITOR_EVENTS.insertPhoto],
      ["Mod-Alt-f", EDITOR_EVENTS.focusFont],
      ["Mod-/", EDITOR_EVENTS.help],
    ] as const) {
      const heard = vi.fn();
      document.addEventListener(name, heard);
      current.commands.keyboardShortcut(keys);
      document.removeEventListener(name, heard);
      expect(heard).toHaveBeenCalledTimes(1);
    }
  });
});

describe("letter extensions", () => {
  it("renders run styles and photos, and parses only valid values", () => {
    const current = make(
      '<p><span style="x" data-size="LARGE" data-ink="INK_RED" data-font="Kalam">a</span><span style="x" data-size="HUGE" data-ink="PINK">b</span></p>' +
        '<img data-attachment-id="u1" data-size="SMALL" alt="s"><img data-attachment-id="u2" data-size="FULL"><img data-attachment-id="u3" data-size="ODD">',
    );
    const html = current.getHTML();
    expect(html).toContain('data-size="LARGE"');
    expect(html).toContain("font-size: 34px");
    expect(html).toContain('data-ink="INK_RED"');
    expect(html).toContain("font-family:");
    expect(html).not.toContain("HUGE");
    expect(html).not.toContain("PINK");
    const sizes = current
      .getJSON()
      .content.filter((node) => node.type === "letterImage")
      .map((node) => node.attrs?.["size"] as string);
    expect(sizes).toEqual(["SMALL", "FULL", "MEDIUM"]);
    expect(html).not.toContain("src=");
  });
});
