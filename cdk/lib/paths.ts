import { fileURLToPath } from "node:url";

/** The backend package, whose handlers NodejsFunction bundles at synth time. */
export const BACKEND_DIR = fileURLToPath(new URL("../../backend", import.meta.url));

/** The web app's build output, which the app stack publishes. */
export const WEB_DIST_DIR = fileURLToPath(new URL("../../web-app/dist", import.meta.url));

/** Absolute path of a file under backend/src. */
export const backendEntry = (relativePath: string): string => `${BACKEND_DIR}/src/${relativePath}`;
