import { defineConfig, devices } from "@playwright/test";

/* Functional tier: the web app against the local stack started with the ci preset (web-app/README.md section 3). */
export default defineConfig({
  testDir: "tests/functional",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: process.env["CI"] !== undefined,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:5173", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npm run dev -- --preset ci",
    cwd: "..",
    url: "http://localhost:5173/health",
    reuseExistingServer: process.env["CI"] === undefined,
    timeout: 60_000,
  },
});
