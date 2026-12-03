import { describe, expect, it } from "vitest";
import { PROD_CUTOVER_COMPLETE } from "../../lib/cutover";

describe("cutover flag", () => {
  it("stays false until leg INF-7 runs the Prod cutover", () => {
    expect(PROD_CUTOVER_COMPLETE).toBe(false);
  });
});
