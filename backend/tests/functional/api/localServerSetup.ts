import type { TestProject } from "vitest/node";
import { startLocalServer } from "../../../src/local/start";
import { createLogger } from "../../../src/logger";

declare module "vitest" {
  export interface ProvidedContext {
    apiUrl: string;
  }
}

/** Starts the local server with the ci preset on a free port for the functional HTTP suite. */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const quiet = createLogger({ level: "ERROR", write: () => undefined, now: () => new Date() });
  const { server, port } = await startLocalServer({ APP_PRESET: "ci", APP_PORT: "0" }, quiet);
  project.provide("apiUrl", `http://localhost:${String(port)}`);
  return () =>
    new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
}
