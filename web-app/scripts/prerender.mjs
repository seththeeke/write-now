#!/usr/bin/env node
/*
 * The last build step (docs/specs/04-web-app.md section 2.1 rule 1): renders each
 * marketing page with the server build of src/prerender/entry.tsx into
 * dist/<path>/index.html, the home page into dist/index.html, and keeps the
 * empty app shell as dist/app.html, which CloudFront serves for every other path.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "dist");
const SERVER = join(ROOT, ".prerender");

/** Where a prerendered path is written under dist/. */
export const outputFile = (path) => (path === "/" ? "index.html" : `${path.slice(1)}/index.html`);

async function main() {
  const entry = await import(pathToFileURL(join(SERVER, "entry.js")).href);
  const shell = readFileSync(join(DIST, "index.html"), "utf8");
  writeFileSync(join(DIST, "app.html"), shell);
  for (const path of entry.PRERENDERED_PATHS) {
    const file = join(DIST, outputFile(path));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, entry.pageDocument(shell, path, await entry.renderPage(path)));
  }
  rmSync(SERVER, { recursive: true, force: true });
  process.stdout.write(`Prerendered ${String(entry.PRERENDERED_PATHS.length)} pages.\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
