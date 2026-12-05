import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const WCAG = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

async function expectAccessible(page: Page): Promise<void> {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

test("every design-system component passes axe, closed and open", async ({ page }) => {
  await page.goto("/gallery");
  await expect(page.getByRole("heading", { level: 1, name: "Component gallery" })).toBeVisible();
  await expectAccessible(page);

  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect(page.getByRole("dialog", { name: "Delete this letter?" })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("button", { name: "Open sheet" }).click();
  await expect(page.getByRole("dialog", { name: "Stationery and font" })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Letter actions" }).click();
  await expect(page.getByRole("menu", { name: "Letter actions" })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Show toast" }).click();
  await expect(page.getByText("Letter saved.")).toBeVisible();
  await expectAccessible(page);
});

test("the layout keeps 44 pixel targets and no horizontal scroll at this width", async ({
  page,
}) => {
  await page.goto("/gallery");
  /* Measure once the fonts have loaded and layout has settled, not mid-load. */
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      ),
    )
    .toBe(false);
  for (const name of ["Sign in", "Start writing"]) {
    const box = await page.getByRole("link", { name, exact: true }).first().boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test("example letters render on their stationery in their own fonts", async ({ page }) => {
  await page.goto("/gallery");
  const letters = page.getByRole("article");
  await expect(letters).toHaveCount(4);
  await expect(letters.first().getByText("Dear Ms. Alvarez,")).toBeVisible();
  const stationery = await page.request.get("/stationery/twig-crest/twig-crest-green.png");
  expect(stationery.status()).toBe(200);
  expect(stationery.headers()["content-type"]).toBe("image/png");
  await expect
    .poll(() =>
      page.evaluate(async () => {
        await document.fonts.ready;
        return ["Caveat", "La Belle Aurore", "Homemade Apple"].every((family) =>
          document.fonts.check(`26px "${family}"`),
        );
      }),
    )
    .toBe(true);
  const box = await letters.first().boundingBox();
  const viewport = page.viewportSize();
  expect(box?.width ?? 0).toBeLessThanOrEqual(viewport?.width ?? 0);
  expect(await page.locator("article img").count()).toBe(0);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
});
