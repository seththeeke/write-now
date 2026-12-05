import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { expectAccessible } from "../../support/accessibility";

const PHOTO = resolve(import.meta.dirname, "../../support/fixtures/letter-photo.png");

test("a Premium writer imports a photo and opens the letter it became", async ({ page }) => {
  await page.goto("/import");
  await page.getByRole("button", { name: /premium/i }).click();
  await expect(page.getByRole("heading", { name: "Import a letter" })).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel("Title").fill("From Grandma");
  await page.getByLabel("Photo of the letter").setInputFiles(PHOTO);
  await page.getByRole("button", { name: "Import" }).click();
  await expect(page.getByRole("heading", { name: "Your letter is ready" })).toBeVisible();
  await expect(page.getByText(/91% confidence/)).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("link", { name: "Open the letter" }).click();
  await expect(page.getByLabel("Title")).toHaveValue("From Grandma");
  await expect(page.getByText("Dear Ada,")).toBeVisible();
});

test("a Free writer sees that import is part of Premium", async ({ page }) => {
  await page.goto("/import");
  await page.getByRole("button", { name: "Avery, an author" }).click();
  await expect(
    page.getByRole("heading", { name: "Photo import is part of Premium" }),
  ).toBeVisible();
  await expectAccessible(page);
});
