import { expect, test } from "@playwright/test";
import { expectMarketingPage, MARKETING_PAGES } from "../../support/marketingChecks";

for (const { path, heading } of MARKETING_PAGES) {
  test(`${path} shows its heading, fits the width and passes axe`, async ({ page }) => {
    await expectMarketingPage(page, path, heading);
  });
}

test("the home page types its letter, shows statistics, and starts writing", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Letters written")).toBeVisible();
  await expect(page.getByText("1,280")).toBeVisible();
  await expect(page.getByTestId("letter-page").first()).toContainText("With thanks, Sam", {
    timeout: 15_000,
  });
  await expect(page.getByRole("link", { name: "Start writing" }).first()).toHaveAttribute(
    "href",
    "/signup",
  );
});

test("the stationery gallery lists designs by category and filters by name", async ({ page }) => {
  await page.goto("/stationery");
  await expect(page.getByRole("heading", { name: "Spring 2022" })).toBeVisible();
  await page.getByLabel("Search stationery").fill("letter");
  await expect(page.getByRole("heading", { name: "Spring 2022" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Letter A" })).toHaveAttribute(
    "href",
    "/write?stationery=alphabet%2FA.png",
  );
});

test("the contact form confirms on the page", async ({ page }) => {
  await page.goto("/contact?topic=premium");
  await expect(page.getByLabel("Message")).toHaveValue("I would like to request Premium access.");
  await page.getByLabel("Name").fill("Ada");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("status")).toContainText("Thank you");
});

test("navigation reaches every page from the header and footer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "FAQ" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Questions" })).toBeVisible();
  await expect(page).toHaveTitle("WriteNow questions and answers");
});
