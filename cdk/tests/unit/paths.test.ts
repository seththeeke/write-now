import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BACKEND_DIR, backendEntry, catalogVersion, WEB_DIST_DIR } from "../../lib/paths";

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

describe("catalogVersion", () => {
  it("hashes the stationery data, changing with any file", () => {
    const dir = mkdtempSync(join(tmpdir(), "catalog-"));
    writeFileSync(join(dir, "a.json"), "{}");
    const first = catalogVersion(dir);
    expect(first).toMatch(/^[0-9a-f]{16}$/);
    writeFileSync(join(dir, "a.json"), '{"x":1}');
    expect(catalogVersion(dir)).not.toBe(first);
    expect(catalogVersion()).toMatch(/^[0-9a-f]{16}$/);
  });
});
