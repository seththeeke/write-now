import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConflictDialog } from "../../../../src/components/editor/ConflictDialog";
import { EditorActions } from "../../../../src/components/editor/EditorActions";
import {
  counts,
  EditorStatusBar,
  statusText,
} from "../../../../src/components/editor/EditorStatusBar";
import { FontPicker } from "../../../../src/components/editor/FontPicker";
import { ShortcutsDialog } from "../../../../src/components/editor/ShortcutsDialog";
import { StationeryPicker } from "../../../../src/components/editor/StationeryPicker";
import { createMemoryServices } from "../../../../src/services/memory/createMemoryServices";
import { fakeServices, renderWithServices } from "../../support/render";

const one = {
  version: 1 as const,
  blocks: [{ type: "paragraph" as const, align: "LEFT" as const, runs: [{ text: "x" }] }],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("status bar", () => {
  it("names every save state and counts words and characters", async () => {
    expect(statusText({ kind: "idle" })).toBe("");
    expect(statusText({ kind: "pending" })).toBe("Unsaved changes");
    expect(statusText({ kind: "saving" })).toBe("Saving");
    expect(statusText({ kind: "conflict", serverRevision: 1 })).toBe(
      "This letter changed elsewhere",
    );
    expect(statusText({ kind: "error", message: "No." })).toBe("Not saved: No.");
    expect(counts(one)).toEqual({ words: 1, characters: 1 });
    const retry = vi.fn();
    render(
      <EditorStatusBar status={{ kind: "error", message: "No." }} content={one} onRetry={retry} />,
    );
    expect(screen.getByText("1 word, 1 character")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });
});

describe("editor dialogs and actions", () => {
  it("lists shortcuts with Cmd on a Mac", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    render(<ShortcutsDialog open onClose={() => undefined} />);
    expect(screen.getAllByText(/Cmd\+B/).length).toBeGreaterThan(0);
  });

  it("waits for the saved version, and shows a sealed letter as unlocked", () => {
    render(
      <ConflictDialog
        mine={{ content: one, fontFamily: "Caveat", stationeryKey: "alphabet/A.png" }}
        saved={undefined}
        imageUrls={{}}
        onKeepMine={() => undefined}
        onKeepSaved={() => undefined}
      />,
    );
    expect(screen.getByText("Loading the saved version")).toBeInTheDocument();
    render(
      <ConflictDialog
        mine={{ content: one, fontFamily: "Caveat" }}
        saved={{
          id: "l1",
          accountId: "a",
          isAuthor: true,
          title: "",
          content: one,
          fontFamily: "Caveat",
          revision: 2,
          createdTimestamp: 1,
          lastModifiedTimestamp: 2,
          share: { shareType: "DRAFT", authorization: "PRIVATE", locked: false },
          imageUrls: {},
        }}
        imageUrls={{}}
        onKeepMine={() => undefined}
        onKeepSaved={() => undefined}
      />,
    );
    expect(screen.getAllByRole("button", { name: "Keep the saved version" })).toHaveLength(1);
    render(
      <EditorActions
        title=""
        onTitle={() => undefined}
        share={{ shareType: "SECRET_KEY", authorization: "PRIVATE", locked: false }}
        focusMode={false}
        onStyle={() => undefined}
        onShortcuts={() => undefined}
        onFocusMode={() => undefined}
        onDelete={() => undefined}
        onShare={undefined}
      />,
    );
    expect(screen.getByText("Sealed with code , unlocked")).toBeInTheDocument();
  });
});

describe("pickers", () => {
  it("loads stationery thumbnails, marks Premium designs, and retries a failed catalog", async () => {
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null;
        set src(_value: string) {
          setTimeout(() => this.onload?.(), 0);
        }
      },
    );
    const pick = vi.fn();
    const { unmount } = renderWithServices(
      <StationeryPicker selected={undefined} onPick={pick} />,
      createMemoryServices(),
    );
    const premium = await screen.findAllByRole("button", { name: /, Premium$/ });
    await waitFor(() => {
      expect(premium[0]?.getAttribute("style")).toContain("background-image");
    });
    await userEvent.click(premium[0] as HTMLElement);
    expect(pick).toHaveBeenCalled();
    unmount();
    const failing = vi.fn(() => Promise.reject(new Error("down")));
    const base = createMemoryServices();
    renderWithServices(
      <StationeryPicker selected={undefined} onPick={pick} />,
      fakeServices({ catalog: { ...base.catalog, stationery: failing } }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it("previews fonts as they scroll into view, and retries a failed catalog", async () => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(private readonly callback: (entries: { isIntersecting: boolean }[]) => void) {}
        observe(): void {
          this.callback([{ isIntersecting: false }]);
          this.callback([{ isIntersecting: true }]);
        }
        disconnect(): void {}
      },
    );
    const pick = vi.fn();
    const { unmount } = renderWithServices(
      <FontPicker selected="Caveat" sample="" onPick={pick} />,
      createMemoryServices(),
    );
    expect((await screen.findAllByText("Dear friend,")).length).toBeGreaterThan(1);
    await userEvent.click(screen.getByRole("button", { name: /^Kalam/ }));
    expect(pick).toHaveBeenCalledWith("Kalam");
    unmount();
    const failing = vi.fn(() => Promise.reject(new Error("down")));
    const base = createMemoryServices();
    renderWithServices(
      <FontPicker selected="" sample="Hi" onPick={pick} />,
      fakeServices({ catalog: { ...base.catalog, fonts: failing } }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(failing).toHaveBeenCalledTimes(2);
  });
});
