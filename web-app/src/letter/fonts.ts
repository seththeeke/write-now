/**
 * Letter fonts (docs/specs/04-web-app.md section 2.11): each catalog family is
 * self-hosted at `/fonts/<slug>.woff2` and loaded on demand with
 * `font-display: swap`, so text shows at once in the fallback face.
 */

/** Families legacy letters name that the catalog holds under another name. */
const LEGACY_ALIASES: Readonly<Record<string, string>> = { "Merienda One": "Merienda" };

/** The face a letter uses when it names no font, and behind every font while it loads. */
export const DEFAULT_LETTER_FONT = "La Belle Aurore";
export const FALLBACK_STACK = "cursive";

/** The catalog family for a stored family name. */
export const canonicalFamily = (family: string): string => LEGACY_ALIASES[family] ?? family;

/** The file slug of a family: lowercase words joined by hyphens. */
export const fontSlug = (family: string): string =>
  canonicalFamily(family)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * A family a stored value can name: catalog families are one plain name. Legacy
 * values such as "Snell Roundhand, cursive" are CSS stacks the browser resolves
 * itself, so they are never fetched.
 */
export const isCatalogFamily = (family: string): boolean => /^[A-Za-z0-9 ]+$/.test(family);

/** The CSS font-family value for a stored family, quoted, with the fallback stack. */
export function fontFamilyCss(family: string): string {
  if (!isCatalogFamily(family)) return family;
  return `"${canonicalFamily(family)}", ${FALLBACK_STACK}`;
}

export interface FontLoader {
  /** Starts loading a family once; later calls for it are free. Resolves when loaded or failed. */
  load(family: string): Promise<void>;
}

/** Loads catalog families through the FontFace API into `fonts`, the document's font set. */
export function createFontLoader(
  fonts: Pick<FontFaceSet, "add"> = document.fonts,
  createFace: (family: string, source: string) => FontFace = (family, source) =>
    new FontFace(family, source, { display: "swap" }),
): FontLoader {
  const loading = new Map<string, Promise<void>>();
  return {
    load(family) {
      if (!isCatalogFamily(family)) return Promise.resolve();
      const name = canonicalFamily(family);
      const existing = loading.get(name);
      if (existing !== undefined) return existing;
      const face = createFace(name, `url(/fonts/${fontSlug(name)}.woff2) format("woff2")`);
      const promise = face.load().then(
        (loaded) => {
          fonts.add(loaded);
        },
        () => undefined,
      );
      loading.set(name, promise);
      return promise;
    },
  };
}
