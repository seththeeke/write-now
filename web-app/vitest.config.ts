import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "jsdom",
      include: ["tests/unit/**/*.test.{ts,tsx}"],
      setupFiles: ["tests/unit/setup.ts"],
      env: { VITE_DATA_MODE: "memory" },
      coverage: {
        provider: "v8",
        include: ["src/**/*.{ts,tsx}"],
        reporter: ["text", "html", "json-summary"],
        thresholds: { lines: 90, branches: 90, functions: 90, statements: 90, perFile: true },
      },
    },
  }),
);
