import { describe, expect, it } from "vitest";
import { QR_PATH, QR_PREFIX, STATIONERY_PATH, STATIONERY_PREFIX } from "../../lib/content";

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
