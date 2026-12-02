import { test } from "@playwright/test";
import { expectHealthy } from "../support/healthChecks";

test("the deployed health page shows OK from its stage API", async ({ page }) => {
  await expectHealthy(page, ["TEST", "PROD"]);
});
