import { defineConfig } from "vitest/config";

/* Reads each deployed stage's stack outputs and checks the site and API answer; read-only. */
export default defineConfig({
  test: {
    include: ["tests/integration/**/*.integration.test.ts"],
    environment: "node",
    testTimeout: 30_000,
  },
});
