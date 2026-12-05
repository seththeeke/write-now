import { expect, test, type Page } from "@playwright/test";
import { sidebar } from "../../support/workspace";
import { expectAccessible, expectNoSidewaysScroll } from "../../support/accessibility";

async function signInAs(page: Page, user: string, path: string): Promise<void> {
  await page.goto(path);
  await page.getByRole("button", { name: user }).click();
}

/* Folders live in the sidebar, which small screens open as a drawer. */
async function chooseFolder(page: Page, name: string): Promise<void> {
  await (
    await sidebar(page)
  )
    .getByRole("navigation", { name: "Folders" })
    .getByRole("link", { name: new RegExp(`^${name}`) })
    .click();
}

test("the author's library shows Recent, share badges and filters", async ({ page }) => {
  await signInAs(page, "Avery, an author", "/library");
  const grid = page.getByRole("list", { name: "Letters" });
  await expect(grid.getByRole("heading", { name: "Notes for Grandma" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Recent" })).toBeVisible();
  await expect(grid.getByText("Sealed with code K7MPQ2XA")).toBeVisible();
  await expect(grid.getByText(/^Scheduled for /)).toBeVisible();
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);

  await page.getByRole("button", { name: "Drafts" }).click();
  await expect(grid.getByRole("heading", { level: 3 })).toHaveCount(1);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: "List view" }).click();
  await expect(page.getByRole("table", { name: "Letters" })).toBeVisible();
  await expectAccessible(page);
  await page.reload();
  await expect(page.getByRole("table", { name: "Letters" })).toBeVisible();
});

test("a writer files, renames, finds and deletes letters", async ({ page, isMobile }) => {
  await signInAs(page, "Avery, an author", "/library");
  const grid = page.getByRole("list", { name: "Letters" });
  await expect(grid.getByRole("heading", { name: "Notes for Grandma" })).toBeVisible();

  await (await sidebar(page)).getByRole("button", { name: "New folder" }).click();
  await page.getByLabel("Folder name").fill("Keepsakes");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Nothing here" })).toBeVisible();
  await expectAccessible(page);
  await (await sidebar(page)).getByRole("link", { name: "Library", exact: true }).click();

  await grid.getByRole("checkbox", { name: "Select A secret for Riley" }).check();
  await grid.getByRole("checkbox", { name: "Select Thank you, Sam" }).check();
  await expect(page.getByRole("region", { name: "Selected letters" })).toContainText(
    "2 letters selected",
  );
  await expectAccessible(page);
  if (isMobile) {
    /* Touch moves through the action bar; the sidebar is a drawer there. */
    await page
      .getByRole("region", { name: "Selected letters" })
      .getByRole("button", { name: "Move to" })
      .click();
    await page.getByRole("menuitem", { name: "Keepsakes" }).click();
  } else {
    const keepsakes = (await sidebar(page)).getByRole("link", { name: /^Keepsakes/ });
    await grid.getByRole("link", { name: "A secret for Riley" }).dragTo(keepsakes);
  }
  await expect(page.getByText("Moved 2 letters to Keepsakes.")).toBeVisible();
  await chooseFolder(page, "Keepsakes");
  await expect(grid.getByRole("heading", { level: 3 })).toHaveCount(2);

  await grid.getByRole("button", { name: "More actions for Thank you, Sam" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Letter title" }).fill("Thanks to Sam");
  await page.keyboard.press("Enter");
  await expect(grid.getByRole("link", { name: "Thanks to Sam" })).toBeVisible();

  await page.getByRole("searchbox", { name: "Search letters" }).fill("thanks sam");
  await expect(grid.getByRole("heading", { level: 3 })).toHaveText(["Thanks to Sam"]);
  await expect(grid.locator("mark").first()).toBeVisible();
  await page.getByRole("searchbox", { name: "Search letters" }).fill("");

  await grid.getByRole("button", { name: "More actions for A secret for Riley" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expectAccessible(page);
  await page
    .getByRole("dialog", { name: "Delete letter" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Deleted 1 letter.")).toBeVisible();
  await expect(grid.getByRole("heading", { level: 3 })).toHaveText(["Thanks to Sam"]);
});

test("the keyboard moves a letter with Move to", async ({ page }) => {
  await signInAs(page, "Avery, an author", "/library?folder=none");
  const grid = page.getByRole("list", { name: "Letters" });
  await grid.getByRole("button", { name: "More actions for A secret for Riley" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Open" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Move to" })).toBeFocused();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Move 1 letter to" });
  await expect(dialog).toBeVisible();
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Family" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Moved 1 letter to Family.")).toBeVisible();
  await expect(grid.getByRole("link", { name: "A secret for Riley" })).toBeHidden();
  await grid.getByRole("link", { name: "Welcome to the neighborhood" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/write\/letter-qr$/);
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
