import { expect, test } from "@playwright/test";
import { createItestUser, WRITES } from "../support/itestUser";
import { sidebar } from "../support/workspace";

/*
 * The library in Test (docs/specs/04-web-app.md section 9, leg WEB-5, and
 * docs/specs/10-web-experience.md section 7): a letter written through the API
 * appears in the library, moves into a new folder there, and opens in the editor.
 */
test("an itest user's letter appears in their library, moves to a folder and opens", async ({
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
    const grid = page.getByRole("list", { name: "Letters" });
    await expect(grid.getByRole("heading", { name: "Integration letter" })).toBeVisible();
    await expect(grid.getByText("Hello from Test")).toBeVisible();
    await expect(grid.getByText("Draft", { exact: true })).toBeVisible();

    await (await sidebar(page)).getByRole("button", { name: "New folder" }).click();
    await page.getByLabel("Folder name").fill("Integration folder");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Integration folder" })).toBeVisible();
    await (await sidebar(page)).getByRole("link", { name: "Library", exact: true }).click();
    await grid.getByRole("checkbox", { name: "Select Integration letter" }).check();
    const bar = page.getByRole("region", { name: "Selected letters" });
    await bar.getByRole("button", { name: "Move to" }).click();
    await page.getByRole("menuitem", { name: "Integration folder" }).click();
    await expect(page.getByText("Moved 1 letter to Integration folder.")).toBeVisible();
    await (await sidebar(page)).getByRole("link", { name: /^Integration folder/ }).click();
    await grid.getByRole("link", { name: "Integration letter" }).dblclick();
    await expect(page).toHaveURL(/\/write\//);
    await expect(page.getByText("Hello from Test")).toBeVisible();
  } finally {
    await user.remove();
  }
});
