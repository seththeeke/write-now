import { describe, expect, it } from "vitest";
import { createImportProviders } from "../../../src/local/importProviders";
import { createStorage } from "../../../src/local/storage";

describe("import providers", () => {
  it.each(["vision", "textract", "fake"] as const)("builds photo import with %s OCR", (choice) => {
    const built = createImportProviders({
      choice,
      storage: createStorage("memory"),
      blobs: { bytes: () => Promise.resolve(undefined) } as never,
      letters: {} as never,
    });
    expect(built.imports).toHaveProperty("importPhoto");
    expect(built.detail.length).toBeGreaterThan(0);
  });
});
