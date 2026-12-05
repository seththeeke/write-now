import { expect, test } from "@playwright/test";
import { createItestUser, WRITES } from "../support/itestUser";

/* The editor in Test (docs/specs/04-web-app.md section 9, leg WEB-6): write, autosave, reload. */
test("an itest user writes a letter that autosaves and reads back after a reload", async ({
  page,
  request,
  baseURL,
}) => {
  test.skip(!WRITES, "Writes run in Test only.");
  const config = (await (
    await request.get(new URL("/config.json", baseURL).toString())
  ).json()) as {
    apiUrl: string;
  };
  const user = await createItestUser();
  try {
    await request.patch(`${config.apiUrl}/v1/me`, {
      headers: { authorization: `Bearer ${await user.idToken()}` },
      data: { termsAcceptedVersion: "2026-12-01" },
    });
    await page.goto("/signin");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
    await page.goto("/write");
    await page.getByLabel("Title").fill("Written in Test");
    await page.getByRole("textbox", { name: "Letter text" }).click();
    await page.keyboard.type("Autosaved through the deployed API.");
    await expect(page.getByRole("status").filter({ hasText: /^Saved at/ })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page).toHaveURL(/\/write\/[^/]+$/);
    await page.reload();
    await expect(page.getByRole("textbox", { name: "Letter text" })).toContainText(
      "Autosaved through the deployed API.",
    );
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Delete letter" }).click();
    await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
  } finally {
    await user.remove();
  }
});
