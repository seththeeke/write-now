import { expect, test } from "@playwright/test";
import { expectAccessible } from "../support/accessibility";

const API = "http://localhost:4000";
const unique = () => `${String(Date.now())}-${String(Math.round(Math.random() * 1e6))}`;

test("the account page saves preferences, unblocks a sender and deletes the account", async ({
  page,
  request,
}) => {
  const email = `account-${unique()}@writenow.test`;
  const headers = { "x-dev-caller": `USER:dev-${email}:${email}` };
  await request.get(`${API}/v1/me`, { headers });
  await request.patch(`${API}/v1/me`, { headers, data: { termsAcceptedVersion: "2026-12-01" } });
  const sender = `sender-${unique()}@writenow.test`;
  const senderMe = await request.get(`${API}/v1/me`, {
    headers: { "x-dev-caller": `USER:dev-${sender}:${sender}` },
  });
  const senderId = ((await senderMe.json()) as { id: string }).id;
  await request.post(`${API}/v1/blocks`, { headers, data: { accountId: senderId } });

  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Strong123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Account", level: 1 })).toBeVisible();
  await expectAccessible(page);

  const opened = page.getByRole("switch", { name: "Email me when my letter is opened" });
  await expect(opened).toHaveAttribute("aria-checked", "true");
  await opened.click();
  await expect(opened).toHaveAttribute("aria-checked", "false");
  const me = await request.get(`${API}/v1/me`, { headers });
  expect(
    ((await me.json()) as { preferences: { emailOnOpened: boolean } }).preferences.emailOnOpened,
  ).toBe(false);

  await page.getByRole("button", { name: `Unblock ${sender}` }).click();
  await expect(page.getByText("You have not blocked anyone.")).toBeVisible();

  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account" });
  await expect(dialog.getByRole("button", { name: "Delete forever" })).toBeDisabled();
  await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
  await dialog.getByRole("button", { name: "Delete forever" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
});
