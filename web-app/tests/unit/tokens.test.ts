import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/* docs/specs/10-web-experience.md section 2.1 rule 1: every token carrying text meets WCAG 2.2 AA where it is used. */
const css = readFileSync("src/index.css", "utf8");

function token(name: string): string {
  const match = new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i").exec(css);
  if (match?.[1] === undefined) throw new Error(`Missing token ${name}`);
  return match[1];
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

const contrast = (a: string, b: string): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
};

describe("color tokens", () => {
  it.each(["primary", "primary-strong", "ink", "muted", "success", "warning", "danger"])(
    "%s reaches 4.5:1 on paper and on white",
    (name) => {
      expect(contrast(token(name), token("paper"))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token(name), "#ffffff")).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(["primary-strong", "ink", "muted"])("%s reaches 4.5:1 on blush", (name) => {
    expect(contrast(token(name), token("blush"))).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps coral to large type, at 3:1 on paper", () => {
    expect(contrast(token("coral"), token("paper"))).toBeGreaterThanOrEqual(3);
  });

  it("keeps the warm brand colors", () => {
    expect(token("paper").toLowerCase()).toBe("#fff8f3");
    expect(token("coral").toLowerCase()).toBe("#e5483f");
    expect(token("primary").toLowerCase()).toBe("#b8322b");
  });
});
