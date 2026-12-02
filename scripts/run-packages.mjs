#!/usr/bin/env node
/*
 * `node scripts/run-packages.mjs <script> [--only a,b] [--staged]` runs one
 * definition-of-done script in every configured package that exists yet:
 * `npm run <script>` where there is a package.json, the matching make target
 * where there is a Makefile (macOS only, since Xcode needs it). The root
 * build, lint and test scripts are this runner, so they work from the first
 * commit and pick up each package as its leg lands.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig, orderedPackages, ROOT } from "./lib/config.mjs";

/** npm script to make target, for Makefile packages. */
export const MAKE_TARGETS = {
  build: "build",
  lint: "lint",
  "test:coverage": "test",
  "test:functional": "test-functional",
  "test:integration": "test-integration",
  ci: "generate",
};

export function parseArgs(argv) {
  const [script, ...rest] = argv;
  if (script === undefined || script.startsWith("--")) throw new Error("Usage: run-packages.mjs <script> [--only a,b] [--staged]");
  const options = { script, only: null, staged: false };
  for (let index = 0; index < rest.length; index += 1) {
    if (rest[index] === "--staged") options.staged = true;
    else if (rest[index] === "--only") {
      options.only = (rest[index + 1] ?? "").split(",").filter(Boolean);
      index += 1;
    } else throw new Error(`Unknown option '${rest[index]}'.`);
  }
  return options;
}

/** Packages with a staged change, from `git diff --cached --name-only` output. */
export function stagedPackages(diffOutput, packages) {
  const changed = new Set(diffOutput.split("\n").filter(Boolean).map((path) => path.split("/")[0]));
  return packages.filter((name) => changed.has(name));
}

/**
 * The runs to make, one per package: a command, or a reason the package is
 * skipped. `has(name, file)` reports whether a package file exists.
 */
export function planRuns({ packages, script, only, has, platform }) {
  return packages
    .filter((name) => only === null || only.includes(name))
    .map((name) => {
      if (has(name, "package.json")) {
        const args = script === "ci" ? ["ci"] : ["run", script, "--if-present"];
        return { name, command: "npm", args };
      }
      if (has(name, "Makefile")) {
        const target = MAKE_TARGETS[script];
        if (target === undefined) return { name, skip: `no make target for '${script}'` };
        if (platform !== "darwin") return { name, skip: "Xcode builds run on macOS only" };
        return { name, command: "make", args: [target] };
      }
      return { name, skip: "not created yet" };
    });
}

export function main(argv, deps = {}) {
  const { root = ROOT, platform = process.platform, run = spawnSync, git = execFileSync, out = process.stdout } = deps;
  const options = parseArgs(argv);
  const config = loadConfig(root);
  let packages = orderedPackages(config);
  if (options.staged) {
    packages = stagedPackages(git("git", ["diff", "--cached", "--name-only", "--diff-filter=ACMR"], { cwd: root, encoding: "utf8" }), packages);
  }
  const has = (name, file) => existsSync(join(root, name, file));
  for (const plan of planRuns({ packages, script: options.script, only: options.only, has, platform })) {
    if (plan.skip !== undefined) {
      out.write(`[${plan.name}] skipped: ${plan.skip}\n`);
      continue;
    }
    out.write(`[${plan.name}] ${plan.command} ${plan.args.join(" ")}\n`);
    const result = run(plan.command, plan.args, { cwd: join(root, plan.name), stdio: "inherit" });
    if (result.status !== 0) {
      out.write(`[${plan.name}] failed with status ${String(result.status)}\n`);
      return result.status ?? 1;
    }
  }
  return 0;
}

/* node:coverage disable */
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`run-packages: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
/* node:coverage enable */
