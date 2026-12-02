#!/usr/bin/env node
/*
 * Runs every npm script, shell script, git hook and Makefile line through
 * the same guard the agent hooks use (scripts/guards/aws-profile-guard.py),
 * so a script that would call AWS without the project profile fails the
 * check, not only an agent session.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./lib/config.mjs";
import { listRepoFiles } from "./lib/repo-files.mjs";

export const GUARD = join(ROOT, "scripts", "guards", "aws-profile-guard.py");

/** Runs one command through the guard; null when allowed, else the guard's message. */
export function checkCommand(command, run = spawnSync) {
  const result = run("python3", [GUARD], { input: JSON.stringify({ tool_input: { command } }), encoding: "utf8" });
  if (result.status === 0) return null;
  return result.stderr.trim() || `guard exited with status ${String(result.status)}`;
}

/** Files whose lines or scripts are shell commands. */
export function isCommandFile(path) {
  return /(^|\/)package\.json$/.test(path) || /(^|\/)Makefile$/.test(path) || path.endsWith(".sh") || path.startsWith(".githooks/");
}

/** Commands to check from one file: npm scripts, or non-comment lines. */
export function commandsIn(path, text) {
  if (path.endsWith("package.json")) {
    const scripts = JSON.parse(text).scripts ?? {};
    return Object.entries(scripts).map(([name, command]) => ({ where: `${path} scripts.${name}`, command }));
  }
  return text
    .split("\n")
    .map((line, index) => ({ where: `${path}:${index + 1}`, command: line.trim() }))
    .filter(({ command }) => command.length > 0 && !command.startsWith("#"));
}

export function main(root = ROOT, out = process.stdout, err = process.stderr, run = spawnSync) {
  let failures = 0;
  for (const path of listRepoFiles(root).filter(isCommandFile)) {
    for (const { where, command } of commandsIn(path, readFileSync(join(root, path), "utf8"))) {
      const problem = checkCommand(command, run);
      if (problem !== null) {
        failures += 1;
        err.write(`${where}: ${problem}\n`);
      }
    }
  }
  if (failures > 0) return 1;
  out.write("check-aws-profile: ok\n");
  return 0;
}

/* node:coverage disable */
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exitCode = main();
/* node:coverage enable */
