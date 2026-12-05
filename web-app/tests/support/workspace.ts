import type { Locator, Page } from "@playwright/test";

/**
 * The workspace sidebar at any width (docs/specs/10-web-experience.md section 2.4):
 * on wide screens the aside, below 1024 pixels the drawer, opened first.
 */
export async function sidebar(page: Page): Promise<Locator> {
  const open = page.getByRole("button", { name: "Open sidebar" });
  if (await open.isVisible()) {
    await open.click();
    return page.getByRole("dialog", { name: "Sidebar" });
  }
  return page.getByRole("complementary", { name: "Sidebar" });
}
