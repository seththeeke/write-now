import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { main, parseArgs, planRuns, stagedPackages } from "../run-packages.mjs";
import { sink, tempRepo } from "./helpers.mjs";

describe("parseArgs", () => {
  it("reads the script, --only and --staged", () => {
    assert.deepEqual(parseArgs(["lint", "--only", "backend,cdk", "--staged"]), { script: "lint", only: ["backend", "cdk"], staged: true });
    assert.deepEqual(parseArgs(["build"]), { script: "build", only: null, staged: false });
    assert.deepEqual(parseArgs(["build", "--only"]).only, []);
  });

  it("rejects a missing script and unknown options", () => {
    assert.throws(() => parseArgs([]), /Usage/);
    assert.throws(() => parseArgs(["--only", "x"]), /Usage/);
    assert.throws(() => parseArgs(["lint", "--all"]), /Unknown option/);
  });
});

describe("stagedPackages", () => {
  it("keeps packages with a staged file", () => {
    assert.deepEqual(stagedPackages("backend/a.ts\ndocs/x.md\n", ["backend", "cdk"]), ["backend"]);
  });
});

describe("planRuns", () => {
  const files = { "backend/package.json": true, "mobile-app/Makefile": true };
  const has = (name, file) => files[`${name}/${file}`] === true;
  const packages = ["backend", "web-app", "mobile-app"];

  it("plans npm, make and skips", () => {
    assert.deepEqual(planRuns({ packages, script: "lint", only: null, has, platform: "darwin" }), [
      { name: "backend", command: "npm", args: ["run", "lint", "--if-present"] },
      { name: "web-app", skip: "not created yet" },
      { name: "mobile-app", command: "make", args: ["lint"] },
    ]);
  });

  it("uses npm ci, skips Xcode off macOS and unknown make targets, and filters with --only", () => {
    assert.deepEqual(planRuns({ packages: ["backend"], script: "ci", only: null, has, platform: "linux" })[0].args, ["ci"]);
    assert.equal(planRuns({ packages: ["mobile-app"], script: "lint", only: null, has, platform: "linux" })[0].skip, "Xcode builds run on macOS only");
    assert.equal(planRuns({ packages: ["mobile-app"], script: "format", only: null, has, platform: "darwin" })[0].skip, "no make target for 'format'");
    assert.deepEqual(planRuns({ packages, script: "lint", only: ["web-app"], has, platform: "darwin" }), [{ name: "web-app", skip: "not created yet" }]);
  });
});

describe("main", () => {
  it("runs each existing package and reports skips", () => {
    const root = tempRepo({ "backend/package.json": { scripts: {} } });
    const calls = [];
    const out = sink();
    const code = main(["build"], { root, platform: "linux", out, run: (command, args) => (calls.push([command, ...args]), { status: 0 }) });
    assert.equal(code, 0);
    assert.deepEqual(calls, [["npm", "run", "build", "--if-present"]]);
    assert.match(out.text(), /\[web-app\] skipped: not created yet/);
  });

  it("stops at the first failure", () => {
    const root = tempRepo({ "backend/package.json": { scripts: {} }, "cdk/package.json": { scripts: {} } });
    const out = sink();
    assert.equal(main(["lint"], { root, out, run: () => ({ status: 2 }) }), 2);
    assert.match(out.text(), /\[backend\] failed with status 2/);
    assert.equal(main(["lint"], { root, out: sink(), run: () => ({ status: null }) }), 1);
  });

  it("limits a staged run to changed packages", () => {
    const root = tempRepo({ "backend/package.json": { scripts: {} }, "cdk/package.json": { scripts: {} } });
    const calls = [];
    main(["lint", "--staged"], { root, out: sink(), git: () => "cdk/lib/a.ts\n", run: (command, args, options) => (calls.push(options.cwd), { status: 0 }) });
    assert.equal(calls.length, 1);
    assert.ok(calls[0].endsWith("/cdk"));
  });
});
