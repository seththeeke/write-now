import { test } from "@playwright/test";
import { expectHealthy } from "../support/healthChecks";

test("the health page shows OK from the local server", async ({ page }) => {
  await expectHealthy(page, ["LOCAL"]);
});
