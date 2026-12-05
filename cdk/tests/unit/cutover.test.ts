import { describe, expect, it } from "vitest";
import { PROD_CUTOVER_COMPLETE } from "../../lib/cutover";

describe("cutover flag", () => {
  it("is true since leg INF-7 ran the Prod cutover", () => {
    expect(PROD_CUTOVER_COMPLETE).toBe(true);
  });
});
