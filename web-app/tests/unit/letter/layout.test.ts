import { describe, expect, it } from "vitest";
import { PAGE_HEIGHT, PAGE_WIDTH, scaleFor, stationeryUrl } from "../../../src/letter/layout";

describe("letter layout", () => {
  it("keeps the stationery proportions", () => {
    expect(PAGE_WIDTH).toBe(800);
    expect(PAGE_HEIGHT).toBe(1036);
  });

  it("scales to the width, never past 1.5 or below 0", () => {
    expect(scaleFor(400)).toBe(0.5);
    expect(scaleFor(4000)).toBe(1.5);
    expect(scaleFor(-5)).toBe(0);
  });

  it("builds encoded stationery URLs", () => {
    expect(stationeryUrl("for-lexie/spot it.png")).toBe("/stationery/for-lexie/spot%20it.png");
  });
});
