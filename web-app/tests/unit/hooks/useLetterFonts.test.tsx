import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { sharedFontLoader, useLetterFonts } from "../../../src/hooks/useLetterFonts";

describe("useLetterFonts", () => {
  it("loads each distinct family once per change", () => {
    const loader = { load: vi.fn(() => Promise.resolve()) };
    const { rerender } = renderHook(
      ({ families }) => {
        useLetterFonts(families, loader);
      },
      { initialProps: { families: ["Caveat", "Caveat", ""] } },
    );
    expect(loader.load.mock.calls).toEqual([["Caveat"]]);
    rerender({ families: ["Caveat"] });
    expect(loader.load).toHaveBeenCalledOnce();
    rerender({ families: ["Caveat", "Merienda"] });
    expect(loader.load.mock.calls).toEqual([["Caveat"], ["Caveat"], ["Merienda"]]);
  });

  it("loads nothing for no families", () => {
    const loader = { load: vi.fn(() => Promise.resolve()) };
    renderHook(() => {
      useLetterFonts([], loader);
    });
    expect(loader.load).not.toHaveBeenCalled();
  });

  it("shares one page loader by default", () => {
    expect(sharedFontLoader()).toBe(sharedFontLoader());
    renderHook(() => {
      useLetterFonts(["Snell Roundhand, cursive"]);
    });
  });
});
