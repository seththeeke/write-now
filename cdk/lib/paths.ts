import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The backend package, whose handlers NodejsFunction bundles at synth time. */
export const BACKEND_DIR = fileURLToPath(new URL("../../backend", import.meta.url));

/** The web app's build output, which the app stack publishes. */
export const WEB_DIST_DIR = fileURLToPath(new URL("../../web-app/dist", import.meta.url));

/** Absolute path of a file under backend/src. */
export const backendEntry = (relativePath: string): string => `${BACKEND_DIR}/src/${relativePath}`;

/** Stationery images, arranged by catalog key, uploaded to each stage's stationery bucket. */
export const STATIONERY_ASSETS_DIR = fileURLToPath(
  new URL("../assets/stationery", import.meta.url),
);

/** A hash of backend/data/stationery/, so the catalog writer reruns whenever a design changes. */
export function catalogVersion(dir: string = join(BACKEND_DIR, "data", "stationery")): string {
  const hash = createHash("sha256");
  for (const file of readdirSync(dir).sort())
    hash.update(file).update(readFileSync(join(dir, file)));
  return hash.digest("hex").slice(0, 16);
}
