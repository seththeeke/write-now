import { defineConfig, devices } from "@playwright/test";

/*
 * Functional tier (web-app/README.md section 3): the web app against the local
 * stack started with the ci preset, and pages whose API routes are not built yet
 * against the memory-mode dev server (tests/functional/memory/).
 */
const MEMORY = "**/memory/**";

export default defineConfig({
  testDir: "tests/functional",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: process.env["CI"] !== undefined,
  reporter: [["list"]],
  /* Reduced motion, so axe measures settled colors; tests of motion itself opt back in. */
  use: { baseURL: "http://localhost:5173", trace: "retain-on-failure", reducedMotion: "reduce" },
  projects: [
    { name: "desktop", testIgnore: MEMORY, use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", testIgnore: MEMORY, use: { ...devices["Pixel 7"] } },
    {
      name: "memory-desktop",
      testMatch: MEMORY,
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:5174" },
    },
    {
      name: "memory-mobile",
      testMatch: MEMORY,
      use: { ...devices["Pixel 7"], baseURL: "http://localhost:5174" },
    },
  ],
  webServer: [
    {
      command: "npm run dev -- --preset ci",
      cwd: "..",
      url: "http://localhost:5173/health",
      reuseExistingServer: process.env["CI"] === undefined,
      timeout: 60_000,
    },
    {
      command: "npm run dev:memory -- --port 5174 --bypass-lock",
      url: "http://localhost:5174/",
      reuseExistingServer: process.env["CI"] === undefined,
      timeout: 60_000,
    },
  ],
});
