import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BACKEND_DIR, backendEntry, WEB_DIST_DIR } from "../../lib/paths";

describe("paths", () => {
  it("points at the backend package and the web build", () => {
    expect(existsSync(`${BACKEND_DIR}/package.json`)).toBe(true);
    expect(WEB_DIST_DIR).toMatch(/web-app\/dist$/);
    expect(backendEntry("controller/web-api/health/handler.ts")).toBe(
      `${BACKEND_DIR}/src/controller/web-api/health/handler.ts`,
    );
    expect(existsSync(backendEntry("controller/web-api/health/handler.ts"))).toBe(true);
  });
});
