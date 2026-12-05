import { defineConfig } from "vitest/config";

/* In-process flows, then the HTTP suite against a local server the global setup starts with the ci preset. */
export default defineConfig({
  test: {
    include: ["tests/functional/**/*.functional.test.ts"],
    environment: "node",
    globalSetup: ["tests/functional/api/localServerSetup.ts"],
    /* The files share one server, and a seed replaces its storage, so they run one at a time. */
    fileParallelism: false,
  },
});
