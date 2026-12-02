import { defineConfig } from "vitest/config";

/* The HTTP suite against a deployed stage at API_URL (backend/README.md section 5). */
export default defineConfig({
  test: {
    include: ["tests/integration/**/*.integration.test.ts"],
    environment: "node",
    testTimeout: 15_000,
  },
});
