import type { Server } from "node:http";
import { logger, type Logger } from "../logger";
import { createProviders } from "./providers";
import { createLocalServer } from "./server";
import { loadSettings } from "./settings";

/** Starts the local server on the configured port and resolves once it listens. */
export async function startLocalServer(
  env: Readonly<Record<string, string | undefined>>,
  log: Logger = logger,
): Promise<{ server: Server; port: number }> {
  const settings = loadSettings(env);
  const providers = createProviders(settings, log);
  const server = createLocalServer({ providers, log, now: () => new Date() });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(settings.port, "127.0.0.1", () => {
      resolve();
    });
  });
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : settings.port;
  providers.setBaseUrl(`http://localhost:${String(port)}`);
  log.info("local server listening", {
    url: `http://localhost:${String(port)}`,
    preset: settings.preset,
  });
  return { server, port };
}

if (process.argv[1]?.endsWith("start.ts") === true) {
  startLocalServer(process.env).catch((error: unknown) => {
    logger.error("local server failed to start", { error });
    process.exitCode = 1;
  });
}
