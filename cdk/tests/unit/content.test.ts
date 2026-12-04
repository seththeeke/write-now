import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PRERENDERED_PATHS,
  QR_PATH,
  QR_PREFIX,
  STATIONERY_PATH,
  STATIONERY_PREFIX,
} from "../../lib/content";

describe("content paths", () => {
  it("map /stationery/<key> to stationary/<key> and /media/qr/<file> to public/qr/<file>", () => {
    const origin = (path: typeof STATIONERY_PATH, uri: string): string =>
      `${path.originPath}${uri.slice(path.urlPrefix.length)}`.slice(1);
    expect(origin(STATIONERY_PATH, "/stationery/alphabet/A.png")).toBe(
      `${STATIONERY_PREFIX}alphabet/A.png`,
    );
    expect(origin(QR_PATH, "/media/qr/abc.png")).toBe(`${QR_PREFIX}abc.png`);
  });
});

describe("prerendered paths", () => {
  it("equal the web app's marketing pages", () => {
    const source = readFileSync("../web-app/src/routes/pageMeta.ts", "utf8");
    const block = source.slice(source.indexOf("MARKETING_META = {"), source.indexOf("} as const"));
    const paths = [...block.matchAll(/^ {2}"(\/[^"]*)": \{/gm)].map((match) => match[1]);
    expect(paths).toEqual([...PRERENDERED_PATHS]);
  });
});
