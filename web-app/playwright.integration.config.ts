import { defineConfig, devices } from "@playwright/test";

/* Integration tier: Playwright against a deployed stage at SMOKE_BASE_URL (web-app/README.md section 3). */
const baseURL = process.env["SMOKE_BASE_URL"];
if (baseURL === undefined || baseURL.length === 0) {
  throw new Error("SMOKE_BASE_URL is not set. Integration tests run against a deployed stage.");
}

export default defineConfig({
  testDir: "tests/integration",
  testMatch: "**/*.spec.ts",
  reporter: [["list"]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
