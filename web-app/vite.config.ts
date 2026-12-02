import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const apiModels = path.resolve(import.meta.dirname, "../backend/src/models/api");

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
  plugins: [react(), tailwindcss(), liveBundleGuard()],
  resolve: { alias: { "@api-models": apiModels }, dedupe: ["zod"] },
  server: { port: 5173, strictPort: true, fs: { allow: [import.meta.dirname, apiModels] } },
  build: { sourcemap: true },
});
