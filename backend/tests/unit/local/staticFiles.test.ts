import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  readStatic,
  resolveUnder,
  stationery,
  STATIONERY_DIR,
} from "../../../src/local/staticFiles";

function root(): string {
  const dir = mkdtempSync(join(tmpdir(), "writenow-static-"));
  mkdirSync(join(dir, "alphabet"));
  writeFileSync(join(dir, "alphabet", "A.png"), "png");
  writeFileSync(join(dir, "tree.PNG"), "PNG");
  writeFileSync(join(dir, "notes.txt"), "text");
  return dir;
}

describe("static files", () => {
  it("points stationery at cdk/assets/stationery", () => {
    expect(STATIONERY_DIR.endsWith("/cdk/assets/stationery/")).toBe(true);
  });

  it("resolves paths under the prefix and refuses ones that leave the root", () => {
    expect(resolveUnder("/r", "/stationery/", "/stationery/a/b.png")).toBe("/r/a/b.png");
    expect(resolveUnder("/r/", "/stationery/", "/stationery/a%20b.png")).toBe("/r/a b.png");
    expect(resolveUnder("/r", "/stationery/", "/stationery/../secret.png")).toBeUndefined();
    expect(resolveUnder("/r", "/stationery/", "/media/a.png")).toBeUndefined();
  });

  it("reads served image types, in any case, and nothing else", async () => {
    const dir = root();
    expect(await stationery("/stationery/alphabet/A.png", dir)).toEqual({
      contentType: "image/png",
      body: Buffer.from("png"),
    });
    expect((await stationery("/stationery/tree.PNG", dir))?.contentType).toBe("image/png");
    expect(await stationery("/stationery/notes.txt", dir)).toBeUndefined();
    expect(await stationery("/stationery/missing.png", dir)).toBeUndefined();
    expect(await stationery("/stationery/../x.png", dir)).toBeUndefined();
    expect(await readStatic(join(dir, "nope.jpg"))).toBeUndefined();
  });
});
