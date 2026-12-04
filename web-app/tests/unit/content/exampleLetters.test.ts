import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXAMPLE_LETTERS } from "../../../src/content/exampleLetters";
import { fontSlug } from "../../../src/letter/fonts";
import { LetterContentSchema } from "../../../src/models/letter";

describe("example letters", () => {
  it("are valid content on real stationery in self-hosted fonts, each different", () => {
    expect(EXAMPLE_LETTERS).toHaveLength(3);
    for (const letter of EXAMPLE_LETTERS) {
      expect(LetterContentSchema.safeParse(letter.content).success, letter.id).toBe(true);
      expect(existsSync(`../cdk/assets/stationery/${letter.stationeryKey}`), letter.id).toBe(true);
      expect(existsSync(`public/fonts/${fontSlug(letter.font)}.woff2`), letter.id).toBe(true);
    }
    expect(new Set(EXAMPLE_LETTERS.map((l) => l.font)).size).toBe(3);
    expect(new Set(EXAMPLE_LETTERS.map((l) => l.stationeryKey)).size).toBe(3);
  });
});
