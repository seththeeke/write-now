import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { expectHealthy } from "../support/healthChecks";

test("the health page shows OK from the local server", async ({ page }) => {
  await expectHealthy(page, ["LOCAL"]);
});

test("the home page links to the health page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "WriteNow" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("link", { name: "Service health" }).click();
  await expect(page).toHaveURL(/\/health$/);
});
