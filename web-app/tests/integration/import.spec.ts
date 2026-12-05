import { resolve } from "node:path";
import { DynamoDBClient, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { expect, test } from "@playwright/test";
import { createItestUser, WRITES } from "../support/itestUser";

const PHOTO = resolve(import.meta.dirname, "../support/fixtures/letter-photo.png");

/*
 * Photo import in Test (docs/specs/04-web-app.md section 9, leg WEB-9): an itest
 * user made Premium imports a photo of a short letter through the page and Textract.
 */
test("a Premium itest user imports a photo through the page", async ({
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
    const me = await request.patch(`${config.apiUrl}/v1/me`, {
      headers: { authorization },
      data: { termsAcceptedVersion: "2026-12-01" },
    });
    await new DynamoDBClient({ region: process.env["AWS_REGION"] ?? "us-east-1" }).send(
      new UpdateItemCommand({
        TableName: "WriteNow-Account-Test",
        Key: { id: { S: ((await me.json()) as { id: string }).id } },
        UpdateExpression: "SET membershipType = :p",
        ExpressionAttributeValues: { ":p": { S: "PREMIUM" } },
      }),
    );
    await page.goto("/signin");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
    await page.goto("/import");
    await page.getByLabel("Title").fill("Imported in Test");
    await page.getByLabel("Photo of the letter").setInputFiles(PHOTO);
    await page.getByRole("button", { name: "Import" }).click();
    await expect(page.getByRole("heading", { name: "Your letter is ready" })).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole("link", { name: "Open the letter" }).click();
    await expect(page.getByText("Dear Grandma,")).toBeVisible();
  } finally {
    await user.remove();
  }
});
