#!/usr/bin/env node
/*
 * npm run fonts:sync (docs/specs/04-web-app.md section 2.11): for every family in
 * backend/data/fonts/, downloads from Google Fonts the regular style (or the
 * italic, when a family has no upright one) as woff2 for the web app and ttf for
 * the iOS app, both limited to the Latin characters letters use, and the family's
 * license, plus the brand faces, as variable fonts, into public/fonts/brand/. Existing files
 * are kept unless --force is given.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CATALOG = join(ROOT, "..", "backend", "data", "fonts");
const OUT = join(ROOT, "public", "fonts");
/* A current browser user agent makes the CSS API answer with woff2; none makes it answer with ttf. */
const WOFF2_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
/** Printable ASCII, Latin-1 letters and symbols, and typographic quotes, dashes and ellipsis. */
export const LETTER_CHARACTERS = [
  ...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)),
  ...Array.from({ length: 96 }, (_, i) => String.fromCharCode(160 + i)),
  "\u2013",
  "\u2014",
  "\u2018",
  "\u2019",
  "\u201c",
  "\u201d",
  "\u2022",
  "\u2026",
  "\u20ac",
].join("");
/** Faces of the site design, not offered for letters (docs/specs/10-web-experience.md section 2.1 rule 2). */
export const BRAND_FAMILIES = [
  { family: "Fraunces", slug: "fraunces", axes: "opsz,wght@9..144,300..800" },
  { family: "Inter", slug: "inter", axes: "wght@300..800" },
];
const LICENSE_DIRS = [
  ["ofl", "OFL.txt"],
  ["apache", "LICENSE.txt"],
  ["ufl", "UFL.txt"],
];

/** The font file URL in a CSS API response, which holds one block when `text` is given. */
export function pickFontUrl(css) {
  const match = /url\((https:[^)]+)\)/.exec(css);
  if (match === null) throw new Error("No font URL in the CSS response.");
  return match[1];
}

/** The google/fonts repository folder name: the family in lowercase without spaces or symbols. */
export const repositoryDir = (family) => family.toLowerCase().replace(/[^a-z0-9]/g, "");

async function fetchOk(url, headers = {}) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${String(response.status)} for ${url}`);
  return response;
}

/**
 * The CSS API URL for a family's regular style, its italic one, or its variable
 * `axes` range, limited to `LETTER_CHARACTERS`.
 */
export function cssUrl(family, italic, axes) {
  const name = encodeURIComponent(family).replace(/%20/g, "+");
  const style = axes !== undefined ? `:${axes}` : italic ? ":ital@1" : "";
  return `https://fonts.googleapis.com/css2?family=${name}${style}&text=${encodeURIComponent(LETTER_CHARACTERS)}`;
}

async function cssFor(family, agent) {
  const headers = agent === undefined ? {} : { "user-agent": agent };
  try {
    return await (await fetchOk(cssUrl(family, false), headers)).text();
  } catch {
    return (await fetchOk(cssUrl(family, true), headers)).text();
  }
}

async function license(family) {
  for (const [folder, file] of LICENSE_DIRS) {
    const url = `https://raw.githubusercontent.com/google/fonts/main/${folder}/${repositoryDir(family)}/${file}`;
    const response = await fetch(url);
    if (response.ok) return response.text();
  }
  throw new Error(`No license found for ${family}.`);
}

async function download(url, path) {
  writeFileSync(path, Buffer.from(await (await fetchOk(url)).arrayBuffer()));
}

async function sync(font, force) {
  const woff2 = join(OUT, `${font.slug}.woff2`);
  const ttf = join(OUT, "ttf", `${font.slug}.ttf`);
  const text = join(OUT, "LICENSES", `${font.slug}.txt`);
  if (force || !existsSync(woff2))
    await download(pickFontUrl(await cssFor(font.family, WOFF2_AGENT)), woff2);
  if (force || !existsSync(ttf)) await download(pickFontUrl(await cssFor(font.family)), ttf);
  if (force || !existsSync(text)) writeFileSync(text, await license(font.family));
}

async function main() {
  const force = process.argv.includes("--force");
  for (const dir of ["", "ttf", "LICENSES"]) mkdirSync(join(OUT, dir), { recursive: true });
  const fonts = readdirSync(CATALOG)
    .filter((file) => file.endsWith(".json"))
    .map((file) => JSON.parse(readFileSync(join(CATALOG, file), "utf8")));
  const failures = [];
  mkdirSync(join(OUT, "brand"), { recursive: true });
  for (const brand of BRAND_FAMILIES) {
    try {
      const file = join(OUT, "brand", `${brand.slug}.woff2`);
      if (force || !existsSync(file))
        await download(
          pickFontUrl(
            await (
              await fetchOk(cssUrl(brand.family, false, brand.axes), { "user-agent": WOFF2_AGENT })
            ).text(),
          ),
          file,
        );
      const text = join(OUT, "brand", `${brand.slug}.txt`);
      if (force || !existsSync(text)) writeFileSync(text, await license(brand.family));
    } catch (error) {
      failures.push(`${brand.family}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  for (const font of fonts) {
    try {
      await sync(font, force);
    } catch (error) {
      failures.push(`${font.family}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  process.stdout.write(
    `Synced ${String(fonts.length - failures.length)} of ${String(fonts.length)} families.\n`,
  );
  if (failures.length > 0) {
    process.stderr.write(`${failures.join("\n")}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
