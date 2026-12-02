import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contractProblems, layoutProblems, main, topLevelDirectories } from "../check-layout.mjs";
import { sink, tempRepo, VALID_CONFIG } from "./helpers.mjs";

const README = "# Package\n";
const COMPLETE_SCRIPTS = { scripts: { build: "tsc", lint: "eslint .", "test:coverage": "vitest", "test:functional": "vitest" } };
const COMPLETE_MAKEFILE = "build:\n\tx\nlint:\n\tx\ntest:\n\tx\ntest-functional:\n\tx\n";

describe("topLevelDirectories", () => {
  it("lists directories that hold files", () => {
    assert.deepEqual(topLevelDirectories(["README.md", "docs/a.md", "backend/x/y.ts", "docs/b.md"]), ["backend", "docs"]);
  });
});

describe("layoutProblems", () => {
  it("rejects unknown directories and missing packages", () => {
    const problems = layoutProblems(VALID_CONFIG, ["backend", "docs", "frontend", "scripts", "web-app", "cdk"]);
    assert.equal(problems.length, 2);
    assert.match(problems[0], /^frontend\/ is not a configured package/);
    assert.match(problems[1], /^mobile-app\/ is configured but missing/);
  });

  it("accepts the configured layout", () => {
    assert.deepEqual(layoutProblems(VALID_CONFIG, ["backend", "cdk", "docs", "mobile-app", "web-app", ".claude"]), []);
  });
});

describe("contractProblems", () => {
  it("names missing npm scripts", () => {
    assert.deepEqual(contractProblems("cdk", { packageJson: JSON.stringify({ scripts: { build: "tsc" } }), makefile: null }), [
      'cdk/package.json has no "lint" script.',
      'cdk/package.json has no "test:coverage" script.',
      'cdk/package.json has no "test:functional" script.',
    ]);
    assert.deepEqual(contractProblems("cdk", { packageJson: "{}", makefile: null }).length, 4);
  });

  it("names missing make targets", () => {
    assert.deepEqual(contractProblems("mobile-app", { packageJson: null, makefile: "build:\n\tx\n" }), [
      'mobile-app/Makefile has no "lint" target.',
      'mobile-app/Makefile has no "test" target.',
      'mobile-app/Makefile has no "test-functional" target.',
    ]);
  });

  it("accepts complete packages and packages not created yet", () => {
    assert.deepEqual(contractProblems("cdk", { packageJson: JSON.stringify(COMPLETE_SCRIPTS), makefile: null }), []);
    assert.deepEqual(contractProblems("mobile-app", { packageJson: null, makefile: COMPLETE_MAKEFILE }), []);
    assert.deepEqual(contractProblems("cdk", { packageJson: null, makefile: null }), []);
  });
});

describe("main", () => {
  it("passes the configured layout", () => {
    const root = tempRepo({
      "backend/README.md": README,
      "backend/package.json": COMPLETE_SCRIPTS,
      "web-app/README.md": README,
      "cdk/README.md": README,
      "mobile-app/README.md": README,
      "mobile-app/Makefile": COMPLETE_MAKEFILE,
    });
    const out = sink();
    assert.equal(main(root, out, sink()), 0);
    assert.equal(out.text(), "check-layout: ok\n");
  });

  it("fails on an unlisted directory", () => {
    const root = tempRepo({ "backend/README.md": README, "web-app/README.md": README, "cdk/README.md": README, "mobile-app/README.md": README, "api/x.ts": "" });
    const err = sink();
    assert.equal(main(root, sink(), err), 1);
    assert.match(err.text(), /api\/ is not a configured package/);
  });
});
