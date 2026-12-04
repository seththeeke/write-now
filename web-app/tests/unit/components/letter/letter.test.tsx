import { act, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LetterBlocks } from "../../../../src/components/letter/LetterBlocks";
import { LetterSurface } from "../../../../src/components/letter/LetterSurface";
import { RunText, Runs, runStyle } from "../../../../src/components/letter/RunText";
import { EXAMPLE_LETTERS } from "../../../../src/content/exampleLetters";
import type { Block } from "../../../../src/models/letter";

const loader = { load: vi.fn(() => Promise.resolve()) };

describe("runStyle and RunText", () => {
  it("map marks, size, ink and font to styles and semantic elements", () => {
    expect(
      runStyle({
        text: "x",
        bold: true,
        italic: true,
        underline: true,
        strike: true,
        size: "LARGE",
        color: "INK_RED",
        font: "Caveat",
      }),
    ).toEqual({
      fontSize: "34px",
      color: "#A3242B",
      fontFamily: '"Caveat", cursive',
      textDecorationLine: "underline line-through",
      fontWeight: 700,
      fontStyle: "italic",
    });
    expect(runStyle({ text: "plain" })).toEqual({});
    render(<RunText run={{ text: "Hello", bold: true, italic: true }} />);
    expect(screen.getByText("Hello").tagName).toBe("EM");
    expect(screen.getByText("Hello").closest("strong")).not.toBeNull();
  });

  it("keeps a line for an empty block", () => {
    const { container } = render(<Runs runs={[]} />);
    expect(container.querySelector("br")).not.toBeNull();
  });
});

const BLOCKS: Block[] = [
  { type: "heading", level: 1, align: "CENTER", runs: [{ text: "Big" }] },
  { type: "heading", level: 2, align: "RIGHT", runs: [{ text: "Small" }] },
  { type: "paragraph", align: "LEFT", runs: [{ text: "Body" }] },
  { type: "list", style: "BULLET", items: [[{ text: "dot" }]] },
  { type: "list", style: "NUMBER", items: [[{ text: "one" }], [{ text: "two" }]] },
  { type: "image", attachmentId: "a1", alt: "A lake", size: "SMALL" },
  { type: "image", attachmentId: "a2", alt: "", size: "FULL" },
  { type: "image", attachmentId: "a3", alt: "A dog", size: "MEDIUM" },
  { type: "closing", runs: [{ text: "Love" }] },
];

describe("LetterBlocks", () => {
  it("renders every node", () => {
    const { container } = render(
      <LetterBlocks blocks={BLOCKS} imageUrls={{ a1: "https://img/a1" }} />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Big" })).toHaveClass("text-center");
    expect(screen.getByRole("heading", { level: 3, name: "Small" })).toHaveClass("text-right");
    expect(container.querySelector("ul li")).toHaveTextContent("dot");
    expect(container.querySelectorAll("ol li")).toHaveLength(2);
    expect(screen.getByRole("img", { name: "A lake" })).toHaveAttribute("src", "https://img/a1");
    expect(screen.getByText("Image not available")).toBeInTheDocument();
    expect(screen.getByText("A dog")).toBeInTheDocument();
    expect(container.querySelector('[data-block="closing"]')).toHaveTextContent("Love");
  });
});

describe("LetterSurface", () => {
  let resize: (() => void) | undefined;
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("draws rich content on stationery as a background, scaled to its width, with its fonts", () => {
    const letter = EXAMPLE_LETTERS[1];
    if (letter === undefined) throw new Error("missing example");
    const { unmount } = render(
      <LetterSurface
        label={letter.label}
        font={letter.font}
        stationeryKey={letter.stationeryKey}
        content={letter.content}
        fontLoader={loader}
      />,
    );
    const article = screen.getByRole("article", { name: letter.label });
    expect(within(article).getByRole("heading", { name: "Ten years" })).toBeInTheDocument();
    expect(within(article).queryByRole("img")).toBeNull();
    const page = screen.getByTestId("letter-page");
    expect(page.style.backgroundImage).toBe('url("/stationery/twig-crest/twig-crest-green.png")');
    expect(page.style.fontFamily).toContain("La Belle Aurore");
    expect(loader.load).toHaveBeenCalledWith("La Belle Aurore");
    Object.defineProperty(article.parentElement, "clientWidth", { value: 400, configurable: true });
    act(() => {
      resize?.();
    });
    expect(page.style.transform).toBe("scale(0.5)");
    unmount();
  });

  it("renders a legacy plain-text letter with its line breaks, on plain paper in the default font", () => {
    render(
      <LetterSurface label="Old letter" legacyBody={"Line one\nLine two"} fontLoader={loader} />,
    );
    const page = screen.getByTestId("letter-page");
    expect(page).toHaveTextContent("Line one Line two");
    expect(page.querySelector("p")).toHaveClass("whitespace-pre-wrap");
    expect(page.style.backgroundImage).toBe("");
    expect(page.style.fontFamily).toContain("La Belle Aurore");
  });

  it("loads the fonts runs name", () => {
    render(
      <LetterSurface
        label="Mixed hands"
        font="Caveat"
        content={{
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "x", font: "Merienda" }] }],
        }}
        fontLoader={loader}
      />,
    );
    expect(loader.load).toHaveBeenCalledWith("Merienda");
  });

  it("renders an empty page with neither content nor body", () => {
    render(<LetterSurface label="Blank" font="Snell Roundhand, cursive" fontLoader={loader} />);
    expect(screen.getByTestId("letter-page").style.fontFamily).toBe("Snell Roundhand, cursive");
  });
});
