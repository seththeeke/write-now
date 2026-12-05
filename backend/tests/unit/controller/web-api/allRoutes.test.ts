import { describe, expect, it } from "vitest";
import { allRoutes } from "../../../../src/controller/web-api/allRoutes";
import { routeKey } from "../../../../src/controller/web-api/shared/route";

describe("allRoutes", () => {
  it("lists every bundle", () => {
    expect(Object.keys(allRoutes)).toEqual([
      "health",
      "accounts",
      "public",
      "letters",
      "safety",
      "schedules",
    ]);
  });

  it("has unique, versioned route keys", () => {
    const keys = Object.values(allRoutes).flatMap((routes) => routes.map(routeKey));
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(key).toMatch(/^(GET|POST|PUT|PATCH|DELETE) \/v1\//);
  });
});
