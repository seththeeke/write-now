import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Static files the local server serves under the paths each stage's CloudFront
 * distribution serves them (docs/specs/02-infrastructure.md section 8). The
 * stationery images come straight from `cdk/assets/stationery/`, so the web app
 * and the iOS simulator show real stationery with no AWS access.
 */

export const STATIONERY_DIR = fileURLToPath(
  new URL("../../../cdk/assets/stationery/", import.meta.url),
);

/** Where the `disk` blobs capability keeps uploads (docs/specs/03-backend.md section 6). */
export const LOCAL_BLOBS_DIR = fileURLToPath(new URL("../../.local/blobs", import.meta.url));

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

export interface StaticFile {
  contentType: string;
  body: Buffer;
}

/** Maps a URL path under `prefix` to a file under `root`, refusing any path that leaves `root`. */
export function resolveUnder(root: string, prefix: string, path: string): string | undefined {
  if (!path.startsWith(prefix)) return undefined;
  const relative = decodeURIComponent(path.slice(prefix.length));
  const file = resolve(root, relative);
  return file.startsWith(root.endsWith(sep) ? root : `${root}${sep}`) ? file : undefined;
}

/** Reads a static file, or undefined when it does not exist or its type is not served. */
export async function readStatic(file: string): Promise<StaticFile | undefined> {
  const contentType = CONTENT_TYPES[extname(file).toLowerCase()];
  if (contentType === undefined) return undefined;
  try {
    return { contentType, body: await readFile(file) };
  } catch {
    return undefined;
  }
}

/** `/stationery/<key>` from the stationery assets, as CloudFront serves it in the stages. */
export async function stationery(
  path: string,
  root: string = STATIONERY_DIR,
): Promise<StaticFile | undefined> {
  const file = resolveUnder(root, "/stationery/", path);
  return file === undefined ? undefined : readStatic(file);
}
