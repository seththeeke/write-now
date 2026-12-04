import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Every marketing page with its main heading (docs/specs/04-web-app.md section 2.1). */
export const MARKETING_PAGES: readonly { path: string; heading: string }[] = [
  { path: "/", heading: "Write a letter worth keeping" },
  { path: "/how-it-works", heading: "How it works" },
  { path: "/pricing", heading: "Pricing" },
  { path: "/stationery", heading: "Stationery" },
  { path: "/faq", heading: "Questions" },
  { path: "/contact", heading: "Contact" },
  { path: "/support", heading: "Support" },
  { path: "/privacy", heading: "Privacy" },
  { path: "/terms", heading: "Terms of use" },
];

/** Opens a page, checks its heading, title, width and accessibility. */
export async function expectMarketingPage(
  page: Page,
  path: string,
  heading: string,
): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await expect(page).toHaveTitle(/WriteNow/);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow, `${path} scrolls sideways`).toBe(false);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations, path).toEqual([]);
}
