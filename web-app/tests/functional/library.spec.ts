import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll } from "../support/accessibility";

const API = "http://localhost:4000";

test("the library lists letters from the local server, newest first, with their badges", async ({
  page,
  request,
}) => {
  const id = `library-${String(Date.now())}-${String(Math.round(Math.random() * 1e6))}`;
  const email = `${id}@writenow.test`;
  const headers = { "x-dev-caller": `USER:dev-${email}:${email}` };
  await request.get(`${API}/v1/me`, { headers });
  await request.patch(`${API}/v1/me`, { headers, data: { termsAcceptedVersion: "2026-12-01" } });
  for (const title of ["First draft", "Second draft"]) {
    await request.post(`${API}/v1/letters`, {
      headers,
      data: {
        title,
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: title }] }],
        },
      },
    });
  }
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Strong123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
  const grid = page.getByRole("list", { name: "Letters" });
  await expect(grid.getByRole("heading", { level: 3 })).toHaveText(["Second draft", "First draft"]);
  await expect(grid.getByText("Draft", { exact: true }).first()).toBeVisible();
  await expectAccessible(page);
  await expectNoSidewaysScroll(page);
});

test("the library shows an error with retry when the API fails", async ({ page }) => {
  let fail = true;
  await page.route("**/v1/letters", async (route) => {
    if (fail)
      await route.fulfill({
        status: 503,
        json: { error: { code: "UNAVAILABLE", message: "x", details: {} } },
      });
    else await route.continue();
  });
  await page.goto("/library");
  await page.getByRole("button", { name: "Avery, an author" }).click();
  const terms = page.getByRole("button", { name: /I accept the terms/ });
  const retry = page.getByRole("button", { name: "Try again" });
  /* The app retries a failed query before it shows the error state. */
  await expect(terms.or(retry)).toBeVisible({ timeout: 20_000 });
  if (await terms.isVisible()) await terms.click();
  await expect(retry).toBeVisible({ timeout: 20_000 });
  await expectAccessible(page);
  fail = false;
  await retry.click();
  await expect(retry).toBeHidden();
});
