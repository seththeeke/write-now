import { describe, expect, it, vi } from "vitest";
import { leaveTo } from "../../../src/routes/leave";

describe("leaveTo", () => {
  it("replaces the page, so the back button does not return to it", () => {
    const location = { replace: vi.fn() };
    leaveTo("/", location);
    expect(location.replace).toHaveBeenCalledWith("/");
  });
});
