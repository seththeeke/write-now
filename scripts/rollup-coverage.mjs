#!/usr/bin/env node
/*
 * Local convenience: reads each package's coverage/coverage-summary.json
 * (written by its test:coverage run) and writes build/coverage/index.html
 * with one row per package. It runs no tests itself.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig, orderedPackages, ROOT } from "./lib/config.mjs";

export const METRICS = ["lines", "branches", "functions", "statements"];

/** One package's totals, or null when it has no report yet. */
export function readTotals(root, name) {
  const path = join(root, name, "coverage", "coverage-summary.json");
  if (!existsSync(path)) return null;
  const summary = JSON.parse(readFileSync(path, "utf8"));
  return Object.fromEntries(METRICS.map((metric) => [metric, summary.total[metric].pct]));
}

/** The rollup page for a map of package name to totals (or null). */
export function renderPage(title, totalsByPackage) {
  const header = METRICS.map((metric) => `<th>${metric}</th>`).join("");
  const rows = Object.entries(totalsByPackage)
    .map(([name, totals]) => {
      const link = `<a href="../../${name}/coverage/index.html">${name}</a>`;
      if (totals === null) return `<tr><td>${link}</td><td colspan="4">not yet generated</td></tr>`;
      return `<tr><td>${link}</td>${METRICS.map((metric) => `<td>${totals[metric]}%</td>`).join("")}</tr>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title} coverage</title>
<style>body{font:16px system-ui;margin:2rem}td,th{padding:.5rem 1rem;text-align:left;border-bottom:1px solid #ccc}</style>
</head><body><h1>${title} coverage</h1>
<table><thead><tr><th>package</th>${header}</tr></thead><tbody>
${rows}
</tbody></table></body></html>
`;
}

export function main(root = ROOT, out = process.stdout) {
  const config = loadConfig(root);
  const totals = Object.fromEntries(orderedPackages(config).map((name) => [name, readTotals(root, name)]));
  const directory = join(root, "build", "coverage");
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, "index.html"), renderPage(config.projectName, totals));
  out.write(`Wrote ${join(directory, "index.html")}\n`);
  return 0;
}

/* node:coverage disable */
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) process.exitCode = main();
/* node:coverage enable */
