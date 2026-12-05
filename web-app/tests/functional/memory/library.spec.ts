import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll } from "../../support/accessibility";

async function signInAs(page: Page, user: string, path: string): Promise<void> {
  await page.goto(path);
  await page.getByRole("button", { name: user }).click();
}

/* Small screens pick a folder from a select, wide ones from the sidebar. */
async function chooseFolder(page: Page, name: string): Promise<void> {
  const select = page.getByLabel("Folder", { exact: true });
  if (await select.isVisible()) await select.selectOption({ label: name });
  else
    await page
      .getByRole("navigation", { name: "Folders" })
      .getByRole("button", { name, exact: true })
      .click();
}

test("the author's library shows share badges, filters, and files letters in folders", async ({
  page,
}) => {
  await signInAs(page, "Avery, an author", "/library");
  await expect(page.getByRole("heading", { name: "Notes for Grandma" })).toBeVisible();
  await expect(page.getByText("Sealed with code K7MPQ2XA")).toBeVisible();
  await expect(page.getByText(/^Scheduled for /)).toBeVisible();
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  await page.getByRole("button", { name: "Drafts" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(1);
  await page.getByRole("button", { name: "All", exact: true }).click();

  await page.getByRole("button", { name: "Move A secret for Riley to" }).click();
  await page.getByRole("menuitem", { name: "Family" }).click();
  await chooseFolder(page, "Family");
  await expect(page.getByRole("heading", { name: "A secret for Riley" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Thank you, Sam" })).toBeHidden();

  await page.getByRole("button", { name: "New folder" }).click();
  await expectAccessible(page);
  await page.getByLabel("Folder name").fill("Keepsakes");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Nothing here" })).toBeVisible();
  await expectAccessible(page);
});

test("the recipient's inbox shows a sealed letter as an envelope", async ({ page }) => {
  await signInAs(page, "Riley, a recipient", "/inbox");
  await expect(page.getByRole("heading", { name: "A secret for Riley" })).toBeVisible();
  await expect(page.getByText("Enter the code to open")).toBeVisible();
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);
});

test("scheduled shares show their send time and cancel after confirming", async ({ page }) => {
  await signInAs(page, "Avery, an author", "/scheduled");
  await expect(page.getByRole("heading", { name: "Happy birthday, Jo" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Cancel share" }).click();
  await expect(page.getByRole("heading", { name: "Nothing scheduled" })).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test("a new user sees the empty states with a next action", async ({ page }) => {
  await signInAs(page, "A Premium writer", "/library");
  await expect(page.getByRole("heading", { name: "No letters yet" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Write a letter" }).first()).toHaveAttribute(
    "href",
    "/write",
  );
  await page.goto("/inbox");
  await expect(page.getByRole("heading", { name: "Your inbox is empty" })).toBeVisible();
  await expectAccessible(page);
});
