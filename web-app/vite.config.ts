import { readFile } from "node:fs/promises";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const apiModels = path.resolve(import.meta.dirname, "../backend/src/models/api");
const stationeryDir = path.resolve(import.meta.dirname, "../cdk/assets/stationery");

/**
 * Serves /stationery/* from cdk/assets/stationery on the dev server, the path each
 * stage's CloudFront serves it at, so memory mode needs no backend
 * (docs/specs/02-infrastructure.md section 8).
 */
export function localStationery(root: string = stationeryDir): Plugin {
  return {
    name: "local-stationery",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/stationery", (request, response, next) => {
        const file = path.resolve(
          root,
          decodeURIComponent((request.url ?? "/").split("?")[0] ?? "").slice(1),
        );
        if (!file.startsWith(`${root}${path.sep}`) || !/\.png$/i.test(file)) {
          next();
          return;
        }
        readFile(file).then(
          (body) => {
            response.setHeader("content-type", "image/png");
            response.end(body);
          },
          () => {
            response.statusCode = 404;
            response.end();
          },
        );
      });
    },
  };
}

/** Fails a live build that still ships memory-mode data (web-app/README.md section 2). */
export function liveBundleGuard(): Plugin {
  let live = false;
  return {
    name: "live-bundle-guard",
    apply: "build",
    configResolved(config) {
      live = config.env["VITE_DATA_MODE"] === "live";
    },
    generateBundle(_options, bundle) {
      if (!live) return;
      const leaks = Object.values(bundle).flatMap((chunk) =>
        chunk.type === "chunk"
          ? Object.keys(chunk.modules).filter((id) => id.includes("/test-data/"))
          : [],
      );
      if (leaks.length > 0) this.error(`Live bundle includes test data:\n  ${leaks.join("\n  ")}`);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), liveBundleGuard(), localStationery()],
  resolve: { alias: { "@api-models": apiModels }, dedupe: ["zod"] },
  server: {
    port: 5173,
    strictPort: true,
    fs: { allow: [import.meta.dirname, apiModels] },
    /* QR images: the local server serves /media/qr/ as CloudFront does in the stages. */
    proxy: { "/media": "http://localhost:4000" },
  },
  build: { sourcemap: true },
});
