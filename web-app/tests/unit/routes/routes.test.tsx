import { describe, expect, it } from "vitest";
import { routes } from "../../../src/routes/routes";

describe("route table", () => {
  it("has the home page and the health check", () => {
    expect(routes.map((route) => route.path)).toEqual(["/", "/health"]);
  });
});
