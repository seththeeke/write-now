import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { listRepoFiles, walkFiles } from "../lib/repo-files.mjs";
import { tempRepo } from "./helpers.mjs";

describe("repo files", () => {
  it("walks the tree without skipped directories", () => {
    const root = tempRepo({ "docs/a.md": "a", "node_modules/x/index.js": "x", "cdk/cdk.out/t.json": "{}" });
    assert.deepEqual(walkFiles(root).sort(), ["blueprint.config.json", "docs/a.md"]);
  });

  it("uses git output when git answers", () => {
    const run = () => "a.md\nb/c.ts\n";
    assert.deepEqual(listRepoFiles("/unused", run), ["a.md", "b/c.ts"]);
  });

  it("falls back to walking when git fails", () => {
    const root = tempRepo({ "docs/a.md": "a" });
    const run = () => {
      throw new Error("not a git repository");
    };
    assert.deepEqual(listRepoFiles(root, run).sort(), ["blueprint.config.json", "docs/a.md"]);
  });
});
