import { expect, test } from "@playwright/test";
import { createItestUser, WRITES } from "../support/itestUser";

/*
 * Sharing in Test (docs/specs/04-web-app.md section 9, leg WEB-7): one itest user
 * seals a letter for another, who signs in through the site and opens it with
 * the code.
 */
test("an itest user opens a sealed letter another sent them", async ({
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
  const author = await createItestUser();
  const reader = await createItestUser();
  try {
    const authorization = `Bearer ${await author.idToken()}`;
    const created = await request.post(`${config.apiUrl}/v1/letters`, {
      headers: { authorization },
      data: {
        title: "Sealed in Test",
        fontFamily: "Caveat",
        content: {
          version: 1,
          blocks: [{ type: "paragraph", align: "LEFT", runs: [{ text: "Opened with the code" }] }],
        },
      },
    });
    const id = ((await created.json()) as { id: string }).id;
    const shared = await request.post(`${config.apiUrl}/v1/letters/${id}/share`, {
      headers: { authorization },
      data: { mode: "SECRET_CODE", visibility: "PRIVATE", receiverEmail: reader.email },
    });
    const { letterCode } = (await shared.json()) as { letterCode: string };
    await request.patch(`${config.apiUrl}/v1/me`, {
      headers: { authorization: `Bearer ${await reader.idToken()}` },
      data: { termsAcceptedVersion: "2026-12-01" },
    });
    await page.goto(`/letters/${id}`);
    await page.getByLabel("Email").fill(reader.email);
    await page.getByLabel("Password", { exact: true }).fill(reader.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Sealed in Test" })).toBeVisible();
    await page.getByLabel("Code").fill(letterCode);
    await page.getByRole("button", { name: "Open the letter" }).click();
    await expect(page.getByText("Opened with the code")).toBeVisible();
    await request.delete(`${config.apiUrl}/v1/letters/${id}`, { headers: { authorization } });
  } finally {
    await author.remove();
    await reader.remove();
  }
});
