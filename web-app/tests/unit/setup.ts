import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

/* Browser APIs jsdom lacks: layout observation and font loading do nothing in unit tests. */
globalThis.ResizeObserver = class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};
globalThis.FontFace = class {
  load(): Promise<FontFace> {
    return Promise.reject(new Error("Fonts do not load in unit tests."));
  }
} as unknown as typeof FontFace;

/* ProseMirror measures ranges to scroll the selection into view; jsdom has no layout. */
if (typeof Range !== "undefined") {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
}
if (typeof document !== "undefined" && typeof document.elementFromPoint !== "function") {
  document.elementFromPoint = () => null;
}

afterEach(() => {
  /* Node-environment tests (prerendering) have no web storage. */
  if (typeof sessionStorage !== "undefined") sessionStorage.clear();
  if (typeof localStorage !== "undefined") localStorage.clear();
  cleanup();
});
