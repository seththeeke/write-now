import { describe, expect, it, vi } from "vitest";
import {
  canonicalFamily,
  createFontLoader,
  fontFamilyCss,
  fontSlug,
  isCatalogFamily,
} from "../../../src/letter/fonts";

describe("font names", () => {
  it("slug families and map legacy aliases", () => {
    expect(fontSlug("La Belle Aurore")).toBe("la-belle-aurore");
    expect(fontSlug("Merienda One")).toBe("merienda");
    expect(canonicalFamily("Caveat")).toBe("Caveat");
  });

  it("quote catalog families and pass CSS stacks through", () => {
    expect(isCatalogFamily("Caveat Brush")).toBe(true);
    expect(isCatalogFamily("Snell Roundhand, cursive")).toBe(false);
    expect(fontFamilyCss("Caveat")).toBe('"Caveat", cursive');
    expect(fontFamilyCss("Snell Roundhand, cursive")).toBe("Snell Roundhand, cursive");
  });
});

describe("createFontLoader", () => {
  function setup(fail = false) {
    const add = vi.fn();
    const faces: { family: string; source: string }[] = [];
    const createFace = (family: string, source: string): FontFace => {
      faces.push({ family, source });
      const face = { family } as FontFace;
      face.load = () => (fail ? Promise.reject(new Error("404")) : Promise.resolve(face));
      return face;
    };
    return { loader: createFontLoader({ add }, createFace), add, faces };
  }

  it("loads each catalog family once from /fonts and adds it to the document", async () => {
    const { loader, add, faces } = setup();
    await Promise.all([loader.load("Merienda One"), loader.load("Merienda")]);
    expect(faces).toEqual([
      { family: "Merienda", source: 'url(/fonts/merienda.woff2) format("woff2")' },
    ]);
    expect(add).toHaveBeenCalledOnce();
  });

  it("skips CSS stacks and survives a failed load", async () => {
    const { loader, add, faces } = setup(true);
    await loader.load("Snell Roundhand, cursive");
    expect(faces).toEqual([]);
    await expect(loader.load("Caveat")).resolves.toBeUndefined();
    expect(add).not.toHaveBeenCalled();
  });

  it("defaults to the document's font set and the FontFace API", async () => {
    const load = vi.fn(() => Promise.resolve({}));
    const FontFaceStub = vi.fn(function (this: { load: typeof load }) {
      this.load = load;
    });
    vi.stubGlobal("FontFace", FontFaceStub);
    const add = vi.fn();
    Object.defineProperty(document, "fonts", { value: { add }, configurable: true });
    await createFontLoader().load("Caveat");
    expect(FontFaceStub).toHaveBeenCalledWith(
      "Caveat",
      'url(/fonts/caveat.woff2) format("woff2")',
      {
        display: "swap",
      },
    );
    expect(add).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});
