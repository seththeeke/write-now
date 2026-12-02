import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Opens /health, expects OK and one of the stages, and checks accessibility with axe. */
export async function expectHealthy(page: Page, stages: readonly string[]): Promise<void> {
  await page.goto("/health");
  await expect(page.getByRole("heading", { level: 1, name: "WriteNow health" })).toBeVisible();
  await expect(page.getByTestId("health-status")).toHaveText("OK");
  const stage = (await page.getByTestId("health-stage").textContent()) ?? "";
  expect(stages).toContain(stage);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}
