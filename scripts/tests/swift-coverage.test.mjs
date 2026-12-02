import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { describe, it } from "node:test";
import { ROOT } from "../lib/config.mjs";
import { tempRepo } from "./helpers.mjs";

const SCRIPT = join(ROOT, "scripts", "check-swift-coverage.py");

const file = (path, covered, count) => ({ filename: path, summary: { lines: { covered, count } } });
const report = (files) => ({ data: [{ files }] });

function run(files, ...args) {
  const root = tempRepo({ "codecov.json": report(files) });
  return spawnSync("python3", [SCRIPT, join(root, "codecov.json"), ...args], { encoding: "utf8" });
}

describe("check-swift-coverage", () => {
  it("passes modules at or above the minimum and ignores tests", () => {
    const result = run([
      file("/k/Sources/AppModels/A.swift", 9, 10),
      file("/k/Sources/AppModels/B.swift", 10, 10),
      file("/k/Sources/Empty/C.swift", 0, 0),
      file("/k/Tests/AppModelsTests/T.swift", 0, 10),
    ]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /ok  AppModels\s+95\.0%/);
  });

  it("fails a module below its bar", () => {
    const result = run([file("/k/Sources/AppSession/A.swift", 92, 100)], "--module", "AppSession=95");
    assert.equal(result.status, 1);
    assert.match(result.stdout, /LOW AppSession/);
  });

  it("rejects bad arguments", () => {
    assert.equal(spawnSync("python3", [SCRIPT], { encoding: "utf8" }).status, 2);
    assert.equal(run([], "--min").status, 2);
    assert.equal(run([], "--colour", "red").status, 2);
    assert.match(run([], "--min", "90", "--module", "X=80").stderr, /below --min/);
  });
});
