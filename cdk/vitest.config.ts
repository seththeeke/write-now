import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    coverage: {
      provider: "v8",
      include: ["lib/**/*.ts", "cutover/**/*.ts"],
      reporter: ["text", "html", "json-summary"],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90, perFile: true },
    },
  },
});
