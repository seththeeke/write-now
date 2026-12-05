import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/* The home page with motion on (docs/specs/10-web-experience.md section 2.2): every section reveals as it scrolls into view. */
test.use({ reducedMotion: "no-preference" });

test("the home page reveals every section on scroll and passes axe once settled", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/can-animate/);
  const sections = [
    "Letters people keep",
    "How it works",
    "Share it your way",
    "Copy text from a photo of a paper letter",
    "Free to write",
    "Questions",
    "Someone would love a letter from you",
  ];
  for (const name of sections) {
    const heading = page.getByRole("heading", { level: 2, name });
    await heading.scrollIntoViewIfNeeded();
    await expect(heading.locator("xpath=ancestor-or-self::*[@data-reveal][1]")).toHaveClass(
      /is-in/,
    );
  }
  await expect(page.getByText("1,280")).toBeVisible({ timeout: 5_000 });
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  await page.waitForTimeout(1200);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
