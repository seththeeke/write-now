import type { Editor } from "@tiptap/core";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EDITOR_EVENTS } from "../../../../src/components/editor/commands";
import { EditorPage } from "../../../../src/pages/app/EditorPage";
import { createDevAuthService, memoryStore } from "../../../../src/services/dev/devAuthService";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import type { Services } from "../../../../src/services/types";
import { renderRoutes } from "../../support/render";

const TABLE = [
  { path: "/write", element: <EditorPage /> },
  { path: "/write/:id", element: <EditorPage /> },
  { path: "/library", element: <p>Library</p> },
];

async function author(): Promise<Services> {
  const services = createMemoryServices(createDevAuthService(memoryStore()));
  await services.auth.signInAs({
    id: "dev-author",
    email: "a@writenow.test",
    label: "a",
    tier: "USER",
  });
  return services;
}

/* TipTap keeps its editor on the editable element. */
async function editorOf(): Promise<Editor> {
  const dom = await screen.findByRole("textbox", { name: "Letter text" });
  return (dom as unknown as { editor: Editor }).editor;
}

const savedStatus = () => screen.findByText(/^Saved at/, {}, { timeout: 4000 });

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("focus-mode");
});

describe("EditorPage", () => {
  it("creates a new letter on its first save and moves to its address", async () => {
    const services = await author();
    const { router } = renderRoutes(TABLE, "/write?stationery=alphabet%2FA.png", services);
    const editor = await editorOf();
    act(() => {
      editor.commands.insertContent("Hello there, friend");
    });
    await userEvent.type(screen.getByLabelText("Title"), "First");
    fireEvent.blur(editor.view.dom);
    await savedStatus();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/write/memory-letter-1");
    });
    expect(screen.getByText("3 words, 19 characters")).toBeInTheDocument();
    const stored = await services.letters.get("memory-letter-1");
    expect(stored).toMatchObject({ title: "First", stationeryKey: "alphabet/A.png" });
    expect(screen.getByRole("textbox", { name: "Letter text" })).toBeInTheDocument();
  });

  it("formats from the toolbar and its selects", async () => {
    renderRoutes(TABLE, "/write/letter-draft", await author());
    const editor = await editorOf();
    act(() => {
      editor.commands.selectAll();
    });
    const toolbar = screen.getByRole("toolbar", { name: "Formatting" });
    for (const name of [
      "Bold",
      "Italic",
      "Underline",
      "Strikethrough",
      "Align center",
      "Align right",
      "Align left",
    ]) {
      await userEvent.click(within(toolbar).getByRole("button", { name }));
    }
    expect(within(toolbar).getByRole("button", { name: "Bold" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.selectOptions(within(toolbar).getByLabelText("Text size"), "TITLE");
    await userEvent.selectOptions(within(toolbar).getByLabelText("Text size"), "NORMAL");
    await userEvent.selectOptions(within(toolbar).getByLabelText("Ink color"), "INK_RED");
    await userEvent.selectOptions(within(toolbar).getByLabelText("Ink color"), "INK_BLACK");
    await waitFor(() => {
      expect(within(toolbar).getByLabelText("Font for the selection")).toContainHTML("Caveat");
    });
    await userEvent.selectOptions(
      within(toolbar).getByLabelText("Font for the selection"),
      "Caveat",
    );
    await userEvent.selectOptions(within(toolbar).getByLabelText("Font for the selection"), "");
    await userEvent.click(within(toolbar).getByRole("button", { name: "Bulleted list" }));
    await userEvent.click(within(toolbar).getByRole("button", { name: "Numbered list" }));
    await userEvent.click(within(toolbar).getByRole("button", { name: "Numbered list" }));
    await userEvent.click(within(toolbar).getByRole("button", { name: "Closing" }));
    expect(within(toolbar).getByRole("button", { name: "Closing" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(within(toolbar).getByRole("button", { name: "Undo" }));
    await userEvent.click(within(toolbar).getByRole("button", { name: "Redo" }));
    expect(editor.getJSON().content[0]?.type).toBe("closing");
    const open = vi.fn();
    document.addEventListener(EDITOR_EVENTS.insertPhoto, open);
    await userEvent.click(within(toolbar).getByRole("button", { name: "Insert photo" }));
    document.removeEventListener(EDITOR_EVENTS.insertPhoto, open);
    expect(open).toHaveBeenCalled();
  });

  it("saves the title, stationery and font, shows a sealed letter's code, and deletes", async () => {
    const services = await author();
    const { router } = renderRoutes(TABLE, "/write/letter-code", services);
    expect(await screen.findByText("Sealed with code K7MPQ2XA, locked")).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText("Title"));
    await userEvent.type(screen.getByLabelText("Title"), "Renamed");
    await userEvent.click(screen.getByRole("button", { name: "Stationery and font" }));
    const panel = screen.getByRole("dialog", { name: "Stationery and font" });
    await userEvent.click(await within(panel).findByRole("button", { name: /^Letter B/ }));
    await userEvent.click(within(panel).getByRole("button", { name: "Plain paper" }));
    await userEvent.click(within(panel).getByRole("tab", { name: "Font" }));
    await userEvent.click(await within(panel).findByRole("button", { name: /^Kalam/ }));
    await userEvent.click(
      within(panel).getAllByRole("button", { name: "Close" })[0] as HTMLElement,
    );
    await savedStatus();
    await waitFor(async () => {
      expect(await services.letters.get("letter-code")).toMatchObject({
        title: "Renamed",
        fontFamily: "Kalam",
      });
    });
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep it" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete letter" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/library");
    });
  });

  it("leaves a new letter without saving when it is deleted", async () => {
    const { router } = renderRoutes(TABLE, "/write", await author());
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete letter" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/library");
    });
  });

  it("shows both versions on a conflict and keeps the one chosen", async () => {
    const services = await author();
    renderRoutes(TABLE, "/write/letter-draft", services);
    const editor = await editorOf();
    await services.letters.update("letter-draft", { expectedRevision: 0, title: "Elsewhere" });
    act(() => {
      editor.commands.insertContent("Mine ");
    });
    fireEvent.blur(editor.view.dom);
    const dialog = await screen.findByRole("dialog", { name: "This letter changed elsewhere" });
    await userEvent.click(
      await within(dialog).findByRole("button", { name: "Keep the saved version" }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(screen.getByLabelText("Title")).toHaveValue("Elsewhere");

    await services.letters.update("letter-draft", { expectedRevision: 1, title: "Again" });
    act(() => {
      editor.commands.insertContent("Second ");
    });
    fireEvent.blur(editor.view.dom);
    const again = await screen.findByRole("dialog", { name: "This letter changed elsewhere" });
    await userEvent.click(within(again).getByRole("button", { name: "Keep my version" }));
    await savedStatus();
  });

  it("keeps changes on the device when offline and restores them on the next visit", async () => {
    const services = await author();
    const update = services.letters.update.bind(services.letters);
    let offline = true;
    services.letters.update = (id, request) =>
      offline ? Promise.reject(new TypeError("Failed to fetch")) : update(id, request);
    const first = renderRoutes(TABLE, "/write/letter-draft", services);
    const editor = await editorOf();
    act(() => {
      editor.commands.insertContent("Offline words ");
    });
    fireEvent.blur(editor.view.dom);
    expect(await screen.findByText("Offline, changes kept on this device")).toBeInTheDocument();
    expect(await services.drafts.get("letter-draft")).toBeDefined();
    first.unmount();

    offline = false;
    renderRoutes(TABLE, "/write/letter-draft", services);
    expect(await screen.findByRole("textbox", { name: "Letter text" })).toHaveTextContent(
      "Offline words",
    );
    await userEvent.click(
      await screen
        .findByRole("button", { name: "Try again" })
        .catch(() => screen.getByLabelText("Title")),
    );
    await waitFor(
      async () => {
        expect(await services.drafts.get("letter-draft")).toBeUndefined();
      },
      { timeout: 4000 },
    );
  });

  it("reports a letter that cannot be opened", async () => {
    const services = await author();
    const get = vi.spyOn(services.letters, "get");
    renderRoutes(TABLE, "/write/missing", services);
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(get.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("link", { name: "Back to your letters" })).toHaveAttribute(
      "href",
      "/library",
    );
  });

  it("opens the shortcuts, toggles distraction-free mode and reacts to editor events", async () => {
    renderRoutes(TABLE, "/write", await author());
    await userEvent.click(await screen.findByRole("button", { name: "Shortcuts" }));
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toHaveTextContent(
      "Closing block",
    );
    await userEvent.click(screen.getAllByRole("button", { name: "Close" })[0] as HTMLElement);
    act(() => {
      document.dispatchEvent(new CustomEvent(EDITOR_EVENTS.help));
    });
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    act(() => {
      document.dispatchEvent(new CustomEvent(EDITOR_EVENTS.focusFont));
    });
    expect(screen.getByLabelText("Font for the selection")).toHaveFocus();
    fireEvent.keyDown(window, { key: "F", ctrlKey: true, shiftKey: true });
    expect(document.documentElement).toHaveClass("focus-mode");
    expect(screen.queryByRole("toolbar")).toBeNull();
    fireEvent.keyDown(window, { key: "x", ctrlKey: true, shiftKey: true });
    await userEvent.click(screen.getByRole("button", { name: "Show controls" }));
    expect(document.documentElement).not.toHaveClass("focus-mode");
  });

  it("uploads a photo and edits its description and size", async () => {
    vi.stubGlobal("createImageBitmap", () => Promise.resolve({ width: 10, height: 10 }));
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:preview" }));
    const services = await author();
    renderRoutes(TABLE, "/write/letter-draft", services);
    const editor = await editorOf();
    const input = await screen.findByLabelText("Choose a photo");
    await userEvent.upload(input, new File(["png"], "a.png", { type: "image/png" }));
    await waitFor(() => {
      expect(editor.getJSON().content.some((node) => node.type === "letterImage")).toBe(true);
    });
    let position = -1;
    editor.state.doc.descendants((node, at) => {
      if (node.type.name === "letterImage") position = at;
    });
    act(() => {
      editor.commands.setNodeSelection(position);
    });
    /*
     * The insert's deferred focus can return to the editor after a click, so the
     * fields are set directly rather than typed into.
     */
    fireEvent.change(await screen.findByLabelText("Photo description"), {
      target: { value: "Garden" },
    });
    fireEvent.change(await screen.findByLabelText("Photo size"), { target: { value: "FULL" } });
    expect(editor.getHTML()).toContain('alt="Garden"');
    expect(editor.getHTML()).toContain('data-size="FULL"');
    expect(editor.getHTML()).toContain('src="blob:preview"');
  });

  it("inserts a photo without a local preview, and reports an upload failure", async () => {
    vi.stubGlobal("createImageBitmap", () => Promise.resolve({ width: 10, height: 10 }));
    const services = await author();
    renderRoutes(TABLE, "/write/letter-draft", services);
    const editor = await editorOf();
    const input = await screen.findByLabelText("Choose a photo");
    fireEvent.change(input, { target: { files: [] } });
    await userEvent.upload(input, new File(["png"], "a.png", { type: "image/png" }));
    await waitFor(() => {
      expect(editor.getHTML()).toContain("data-attachment-id");
    });
    services.uploads.upload = () =>
      Promise.reject(new Error("The photo did not upload. Try again."));
    await userEvent.upload(input, new File(["png"], "b.png", { type: "image/png" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The photo did not upload.");
  });

  it("explains a photo the browser cannot read", async () => {
    renderRoutes(TABLE, "/write/letter-draft", await author());
    await userEvent.upload(
      await screen.findByLabelText("Choose a photo"),
      new File(["?"], "a.heic", { type: "image/heic" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("cannot be read here");
  });
});
