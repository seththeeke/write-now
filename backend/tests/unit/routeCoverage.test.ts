import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allRoutes } from "../../src/controller/web-api/allRoutes";
import { routeKey } from "../../src/controller/web-api/shared/route";

const INTEGRATION_DIR = join(import.meta.dirname, "../integration");

/** Every `describeRoute("<METHOD> <path>", ...)` declared in the integration suite. */
function declaredRoutes(): Set<string> {
  const declared = new Set<string>();
  for (const file of readdirSync(INTEGRATION_DIR, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".integration.test.ts")) continue;
    const text = readFileSync(join(INTEGRATION_DIR, file), "utf8");
    for (const match of text.matchAll(/describeRoute\(\s*"([A-Z]+ [^"]+)"/g)) {
      if (match[1] !== undefined) declared.add(match[1]);
    }
  }
  return declared;
}

describe("route coverage (docs/standards/testing.md section 3)", () => {
  const declared = declaredRoutes();
  const routes = Object.values(allRoutes).flatMap((list) => list.map(routeKey));

  it.each(routes)("%s has an integration test", (route) => {
    expect(declared).toContain(route);
  });

  it("declares no integration test for a route that does not exist", () => {
    expect([...declared].filter((route) => !routes.includes(route))).toEqual([]);
  });
});
