import { expect, test } from "@playwright/test";
import { createItestUser, WRITES } from "../support/itestUser";

/*
 * The account page in Test (docs/specs/04-web-app.md section 9, leg WEB-8): an
 * itest user turns an email preference off, then deletes their account.
 */
test("an itest user saves a preference and deletes their account", async ({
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
    const authorization = `Bearer ${await user.idToken()}`;
    await request.patch(`${config.apiUrl}/v1/me`, {
      headers: { authorization },
      data: { termsAcceptedVersion: "2026-12-01" },
    });
    await page.goto("/signin");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
    await page.goto("/account");
    const opened = page.getByRole("switch", { name: "Email me when my letter is opened" });
    await opened.click();
    await expect(opened).toHaveAttribute("aria-checked", "false");
    const me = await request.get(`${config.apiUrl}/v1/me`, { headers: { authorization } });
    expect(
      ((await me.json()) as { preferences: { emailOnOpened: boolean } }).preferences.emailOnOpened,
    ).toBe(false);
    await page.getByRole("button", { name: "Delete account" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete your account" });
    await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
    await dialog.getByRole("button", { name: "Delete forever" }).click();
    await expect(page).toHaveURL(new URL("/", baseURL).toString());
  } finally {
    await user.remove();
  }
});
