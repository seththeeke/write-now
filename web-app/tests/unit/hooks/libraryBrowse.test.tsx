import { render } from "@testing-library/react";
import type { MouseEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  draggedLetters,
  letterHandlers,
  useBrowser,
  type Browser,
} from "../../../src/components/library/browserContext";
import { Thumbnail } from "../../../src/components/library/Thumbnail";
import { Highlight } from "../../../src/components/library/Highlight";
import { bulkMessage, eachLetter } from "../../../src/hooks/useLetterActions";
import { matches, readView, searchTerms, sortLetters } from "../../../src/hooks/useLibraryBrowse";
import { EMPTY_SELECTION, pick } from "../../../src/hooks/useSelection";
import type { LetterSummary } from "../../../src/models/library";
import { LIBRARY_LETTERS } from "../../../test-data/library";

const ORDER = ["a", "b", "c", "d"];
const plain = { shift: false, toggle: false };

describe("selection model", () => {
  it("selects one, toggles with Ctrl or Cmd, and extends a range with Shift", () => {
    let state = pick(EMPTY_SELECTION, "b", plain, ORDER);
    expect([...state.ids]).toEqual(["b"]);
    state = pick(state, "d", { shift: true, toggle: false }, ORDER);
    expect([...state.ids]).toEqual(["b", "c", "d"]);
    state = pick(state, "a", { shift: true, toggle: false }, ORDER);
    expect([...state.ids]).toEqual(["a", "b"]);
    state = pick(state, "d", { shift: false, toggle: true }, ORDER);
    expect([...state.ids].sort()).toEqual(["a", "b", "d"]);
    state = pick(state, "d", { shift: false, toggle: true }, ORDER);
    expect([...state.ids].sort()).toEqual(["a", "b"]);
    state = pick(state, "a", { shift: true, toggle: true }, ORDER);
    expect([...state.ids].sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("treats Shift without an anchor still shown as a plain pick", () => {
    const state = pick(
      { ids: new Set(["x"]), anchor: "x" },
      "c",
      { shift: true, toggle: false },
      ORDER,
    );
    expect([...state.ids]).toEqual(["c"]);
  });
});

describe("search, sort and view", () => {
  const letters: LetterSummary[] = structuredClone(LIBRARY_LETTERS);

  it("matches every word of a search in the title or preview", () => {
    expect(searchTerms("  Garden  GRANDMA ")).toEqual(["garden", "grandma"]);
    expect(searchTerms("   ")).toEqual([]);
    const found = letters.filter((letter) => matches(letter, searchTerms("garden grandma")));
    expect(found.map((letter) => letter.title)).toEqual(["Notes for Grandma"]);
  });

  it("sorts by edit, creation and title in either direction", () => {
    const titles = (key: "edited" | "created" | "title", descending: boolean) =>
      sortLetters(letters, { key, descending }).map((letter) => letter.title);
    expect(titles("edited", true)[0]).toBe("Notes for Grandma");
    expect(titles("edited", false)[0]).toBe("Welcome to the neighborhood");
    expect(titles("created", true)[0]).toBe("Happy birthday, Jo");
    expect(titles("title", true)[0]).toBe("A secret for Riley");
    expect(titles("title", false)[0]).toBe("Welcome to the neighborhood");
  });

  it("reads the kept view, falling back to the grid", () => {
    expect(readView({ getItem: () => "list" })).toBe("list");
    expect(readView({ getItem: () => null })).toBe("grid");
    expect(
      readView({
        getItem: () => {
          throw new Error("blocked");
        },
      }),
    ).toBe("grid");
  });

  it("marks the searched words, escaping their characters", () => {
    const { container } = render(
      <p>
        <Highlight text="Dear (Grandma), dear friend" terms={["dear", "(grandma)"]} />
      </p>,
    );
    expect([...container.querySelectorAll("mark")].map((mark) => mark.textContent)).toEqual([
      "Dear",
      "(Grandma)",
      "dear",
    ]);
    const plainText = render(<Highlight text="Untouched" terms={[]} />);
    expect(plainText.container.textContent).toBe("Untouched");
  });
});

describe("bulk actions", () => {
  it("reports the letters that failed, with the first reason", async () => {
    const result = await eachLetter(["a", "b", "c"], (id) =>
      id === "a" ? Promise.resolve() : Promise.reject(new Error(`No ${id}.`)),
    );
    expect(result).toEqual({ failed: ["b", "c"], reason: "No b." });
    expect(await eachLetter(["a"], () => Promise.reject(new Error("x")))).toEqual({
      failed: ["a"],
      reason: "x",
    });
    /* A thenable that rejects with something other than an Error. */
    const odd = {
      then: (_resolve: unknown, reject: (reason: unknown) => void) => {
        reject("odd");
      },
    };
    expect((await eachLetter(["a"], () => Promise.resolve(odd))).reason).toBe("Unknown error.");
    expect(await eachLetter(["a"], () => Promise.resolve())).toEqual({ failed: [] });
  });

  it("words the toast for moves and deletes", () => {
    expect(bulkMessage("move", 2, { failed: [] }, "Family")).toEqual({
      message: "Moved 2 letters to Family.",
      tone: "success",
    });
    expect(bulkMessage("move", 1, { failed: [] }).message).toBe("Moved 1 letter to Unfiled.");
    expect(bulkMessage("delete", 3, { failed: [] }).message).toBe("Deleted 3 letters.");
    expect(bulkMessage("delete", 3, { failed: ["a"], reason: "Gone." })).toEqual({
      message: "Could not delete 1 letter: Gone.",
      tone: "danger",
    });
    expect(bulkMessage("move", 3, { failed: ["a", "b"] }).message).toBe(
      "Could not move 2 letters: Unknown error.",
    );
  });

  it("reads dragged letters, ignoring anything else", () => {
    expect(draggedLetters({ getData: () => '["a",1,"b"]' })).toEqual(["a", "b"]);
    expect(draggedLetters({ getData: () => '{"a":1}' })).toEqual([]);
    expect(draggedLetters({ getData: () => "" })).toEqual([]);
  });
});

describe("letter pieces", () => {
  it("draws a thumbnail without a preview or stationery", () => {
    const { container } = render(<Thumbnail letter={{ fontFamily: "Caveat" }} />);
    expect(container.querySelector("p")).toBeNull();
  });

  it("needs the browser around a letter, and leaves a right-click without a menu alone", () => {
    expect(() => render(<Probe />)).toThrow("inside the library browser");
    const browser = { selection: { has: () => true } } as unknown as Browser;
    const preventDefault = vi.fn();
    const event = {
      currentTarget: document.createElement("article"),
      preventDefault,
    } as unknown as MouseEvent<HTMLElement>;
    letterHandlers(browser, "a").onContextMenu(event);
    expect(preventDefault).not.toHaveBeenCalled();
  });
});

function Probe(): null {
  useBrowser();
  return null;
}
