import { resolve } from "node:path";
import { DynamoDBClient, QueryCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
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
  /* Signing in, uploading and a real Textract read take about 15 seconds. */
  test.setTimeout(90_000);
  const config = (await (
    await request.get(new URL("/config.json", baseURL).toString())
  ).json()) as {
    apiUrl: string;
  };
  const user = await createItestUser();
  try {
    const token = await user.idToken();
    /*
     * Each bundle caches an account for five minutes once it resolves it, so the
     * account is provisioned through the safety bundle, which this page never
     * calls, and made Premium with the Terms accepted before the page signs in.
     */
    await request.get(`${config.apiUrl}/v1/blocks`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const sub = (
      JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString()) as { sub: string }
    ).sub;
    const dynamodb = new DynamoDBClient({ region: process.env["AWS_REGION"] ?? "us-east-1" });
    const found = await dynamodb.send(
      new QueryCommand({
        TableName: "WriteNow-Account-Test",
        IndexName: "AuthReferenceIndex",
        KeyConditionExpression: "authenticationReferenceId = :s",
        ExpressionAttributeValues: { ":s": { S: sub } },
      }),
    );
    await dynamodb.send(
      new UpdateItemCommand({
        TableName: "WriteNow-Account-Test",
        Key: { id: { S: found.Items?.[0]?.["id"]?.S ?? "" } },
        UpdateExpression: "SET membershipType = :p, termsAcceptedVersion = :t",
        ExpressionAttributeValues: { ":p": { S: "PREMIUM" }, ":t": { S: "2026-12-01" } },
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
