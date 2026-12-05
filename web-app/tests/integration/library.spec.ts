import { expect, test } from "@playwright/test";
import { createItestUser, WRITES } from "../support/itestUser";

/*
 * The library in Test (docs/specs/04-web-app.md section 9, leg WEB-5): a letter
 * written through the API appears in the signed-in user's library.
 */
test("an itest user's letter appears in their library", async ({ page, request, baseURL }) => {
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
    const created = await request.post(`${config.apiUrl}/v1/letters`, {
      headers: { authorization },
      data: {
        title: "Integration letter",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Hello from Test" }] }],
        },
      },
    });
    expect(created.status()).toBe(201);
    await page.goto("/signin");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Integration letter" })).toBeVisible();
    await expect(page.getByText("Hello from Test")).toBeVisible();
    await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  } finally {
    await user.remove();
  }
});
