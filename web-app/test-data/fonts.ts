import type { Font } from "../src/models/editor";

/** A few catalog fonts for memory mode, each with its file in public/fonts/. */
const font = (family: string, category: Font["category"]): Font => {
  const slug = family.toLowerCase().replace(/ /g, "-");
  return { family, slug, category, file: `/fonts/${slug}.woff2` };
};

export const MEMORY_FONTS: Font[] = [
  font("Caveat", "HANDWRITING"),
  font("Dancing Script", "SCRIPT"),
  font("Great Vibes", "SCRIPT"),
  font("Homemade Apple", "HANDWRITING"),
  font("Indie Flower", "HANDWRITING"),
  font("Kalam", "HANDWRITING"),
  font("La Belle Aurore", "HANDWRITING"),
  font("Patrick Hand", "HANDWRITING"),
];
