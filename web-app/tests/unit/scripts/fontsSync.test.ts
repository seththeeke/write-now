import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cssUrl,
  LETTER_CHARACTERS,
  pickFontUrl,
  repositoryDir,
} from "../../../scripts/fonts-sync.mjs";

describe("fonts:sync", () => {
  it("asks for the letter characters, upright or italic", () => {
    const url = cssUrl("La Belle Aurore", false);
    expect(url.startsWith("https://fonts.googleapis.com/css2?family=La+Belle+Aurore&text=")).toBe(
      true,
    );
    expect(cssUrl("Molle", true)).toContain("family=Molle:ital@1&");
    expect(LETTER_CHARACTERS).toContain("é");
    expect(LETTER_CHARACTERS).toContain("’");
  });

  it("reads the font URL and the repository folder", () => {
    expect(
      pickFontUrl("@font-face { src: url(https://fonts.gstatic.com/a.woff2) format('woff2'); }"),
    ).toBe("https://fonts.gstatic.com/a.woff2");
    expect(() => pickFontUrl("nothing")).toThrow("No font URL");
    expect(repositoryDir("Homemade Apple")).toBe("homemadeapple");
  });

  it("has a woff2, a ttf and a license for every catalog family", () => {
    const catalog = readdirSync("../backend/data/fonts").map(
      (file) =>
        JSON.parse(readFileSync(`../backend/data/fonts/${file}`, "utf8")) as {
          slug: string;
          file: string;
        },
    );
    expect(catalog.length).toBe(219);
    const files = new Set(readdirSync("public/fonts"));
    const ttf = new Set(readdirSync("public/fonts/ttf"));
    const licenses = new Set(readdirSync("public/fonts/LICENSES"));
    for (const font of catalog) {
      expect(font.file).toBe(`/fonts/${font.slug}.woff2`);
      expect(files.has(`${font.slug}.woff2`), font.slug).toBe(true);
      expect(ttf.has(`${font.slug}.ttf`), font.slug).toBe(true);
      expect(licenses.has(`${font.slug}.txt`), font.slug).toBe(true);
    }
  });
});
