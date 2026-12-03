import { defineConfig } from "vitest/config";

/* synth.test.ts: the whole app synthesized, with real Lambda bundling and cdk-nag (cdk/README.md section 1). */
export default defineConfig({
  test: {
    include: ["tests/functional/**/*.test.ts"],
    environment: "node",
    testTimeout: 180_000,
  },
});
