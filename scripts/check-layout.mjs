#!/usr/bin/env node
/*
 * Directory lock (docs/standards/repository-layout.md). Fails when a
 * top-level directory is neither a configured package nor a fixed tooling
 * directory, when a configured package directory is missing, or when a
 * package does not expose the scripts the definition of done runs.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig, ROOT } from "./lib/config.mjs";
import { listRepoFiles } from "./lib/repo-files.mjs";

/** Top-level directories that are tooling, not packages. */
export const FIXED_DIRECTORIES = ["docs", "scripts", ".claude", ".cursor", ".github", ".githooks", ".vscode"];

/** npm scripts every Node package defines (docs/standards/definition-of-done.md). */
export const REQUIRED_NPM_SCRIPTS = ["build", "lint", "test:coverage", "test:functional"];

/** Make targets the mobile package defines (mobile-app/README.md). */
export const REQUIRED_MAKE_TARGETS = ["build", "lint", "test", "test-functional"];

/** Top-level directories that hold at least one listed file. */
export function topLevelDirectories(paths) {
  return [...new Set(paths.filter((path) => path.includes("/")).map((path) => path.split("/")[0]))].sort();
}

/** Layout problems for the configured packages and the repository's top-level directories. */
export function layoutProblems(config, directories) {
  const allowed = new Set([...FIXED_DIRECTORIES, ...config.packages]);
  const problems = directories
    .filter((name) => !allowed.has(name))
    .map((name) => `${name}/ is not a configured package. Add it to blueprint.config.json "packages" with a spec, or remove it.`);
  for (const name of config.packages) {
    if (!directories.includes(name)) problems.push(`${name}/ is configured but missing. Remove it with npm run configure -- --remove-package ${name}.`);
  }
  return problems;
}

/** Contract problems for one package directory, given its package.json text or Makefile text. */
export function contractProblems(name, { packageJson, makefile }) {
  if (packageJson !== null) {
    const scripts = JSON.parse(packageJson).scripts ?? {};
    return REQUIRED_NPM_SCRIPTS.filter((script) => typeof scripts[script] !== "string").map(
      (script) => `${name}/package.json has no "${script}" script.`,
    );
  }
  if (makefile !== null) {
    return REQUIRED_MAKE_TARGETS.filter((target) => !new RegExp(`^${target}:`, "m").test(makefile)).map(
      (target) => `${name}/Makefile has no "${target}" target.`,
    );
  }
  return [];
}

export function main(root = ROOT, out = process.stdout, err = process.stderr) {
  const config = loadConfig(root);
  const problems = layoutProblems(config, topLevelDirectories(listRepoFiles(root)));
  for (const name of config.packages) {
    const read = (file) => (existsSync(join(root, name, file)) ? readFileSync(join(root, name, file), "utf8") : null);
    problems.push(...contractProblems(name, { packageJson: read("package.json"), makefile: read("Makefile") }));
  }
  for (const problem of problems) err.write(`${problem}\n`);
  if (problems.length > 0) {
    err.write(`check-layout: ${problems.length} problem(s). See docs/standards/repository-layout.md.\n`);
    return 1;
  }
  out.write("check-layout: ok\n");
  return 0;
}

/* node:coverage disable */
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exitCode = main();
/* node:coverage enable */
