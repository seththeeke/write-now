import AxeBuilder from "@axe-core/playwright";
import { sidebar } from "../support/workspace";
import { expect, test, type Page } from "@playwright/test";

const WCAG = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

async function expectAccessible(page: Page): Promise<void> {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

test("a signed-out visit to the library goes to sign in, and a picked user lands back in it", async ({
  page,
}) => {
  await page.goto("/library");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Avery, an author" }).click();
  /* The local server keeps the account between projects, so only its first sign-in sees the Terms. */
  const terms = page.getByRole("heading", { name: "Terms of use" });
  const library = page.getByRole("heading", { name: "Your letters" });
  await expect(terms.or(library)).toBeVisible();
  if (await terms.isVisible()) {
    await expectAccessible(page);
    await page.getByRole("button", { name: /I accept the terms/ }).click();
  }
  await expect(library).toBeVisible();
  await expectAccessible(page);
  await (await sidebar(page)).getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
});

test("signing up provisions the account on the local server with the names given", async ({
  page,
  request,
}) => {
  const email = `signup-${String(Date.now())}-${String(Math.round(Math.random() * 1e6))}@writenow.test`;
  await page.goto("/signup");
  await expectAccessible(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Strong123");
  await page.getByLabel("First name (optional)").fill("Nia");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
  await page.getByLabel("Verification code").fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
  await expect(
    (await sidebar(page)).getByRole("button", { name: "Account menu for Nia" }),
  ).toBeVisible();
  const me = await request.get("http://localhost:4000/v1/me", {
    headers: { "x-dev-caller": `USER:dev-${email}:${email}` },
  });
  expect(await me.json()).toMatchObject({
    email,
    firstName: "Nia",
    termsAcceptedVersion: "2026-12-01",
  });
});

test("the password reset pages are accessible and explain the move to migrated users", async ({
  page,
}) => {
  await page.goto("/reset-password?email=old%40writenow.test&migrated=1");
  await expect(
    page.getByText("We moved WriteNow to a new home. Check your email for a reset code."),
  ).toBeVisible();
  await expectAccessible(page);
  await page.goto("/forgot-password");
  await expectAccessible(page);
});
