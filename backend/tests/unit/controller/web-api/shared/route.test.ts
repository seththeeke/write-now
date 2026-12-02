import { describe, expect, it } from "vitest";
import { routeKey } from "../../../../../src/controller/web-api/shared/route";

describe("routeKey", () => {
  it("joins method and path the way API Gateway does", () => {
    expect(routeKey({ method: "PATCH", path: "/v1/letters/{id}" })).toBe("PATCH /v1/letters/{id}");
  });
});
