import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { main, readTotals, renderPage } from "../rollup-coverage.mjs";
import { sink, tempRepo } from "./helpers.mjs";

const pct = (value) => ({ pct: value });
const SUMMARY = { total: { lines: pct(95), branches: pct(91), functions: pct(97), statements: pct(95) } };

describe("rollup-coverage", () => {
  it("reads totals or null", () => {
    const root = tempRepo({ "backend/coverage/coverage-summary.json": SUMMARY });
    assert.deepEqual(readTotals(root, "backend"), { lines: 95, branches: 91, functions: 97, statements: 95 });
    assert.equal(readTotals(root, "cdk"), null);
  });

  it("renders a row per package", () => {
    const page = renderPage("Acme", { backend: { lines: 95, branches: 91, functions: 97, statements: 95 }, cdk: null });
    assert.match(page, /<title>Acme coverage<\/title>/);
    assert.match(page, /<td>91%<\/td>/);
    assert.match(page, /not yet generated/);
  });

  it("writes build/coverage/index.html", () => {
    const root = tempRepo({ "backend/coverage/coverage-summary.json": SUMMARY });
    const out = sink();
    assert.equal(main(root, out), 0);
    assert.match(readFileSync(join(root, "build", "coverage", "index.html"), "utf8"), /backend/);
    assert.match(out.text(), /Wrote/);
  });
});
