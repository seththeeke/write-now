import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { expectAccessible } from "../support/accessibility";

const API = "http://localhost:4000";
const unique = () => `${String(Date.now())}-${String(Math.round(Math.random() * 1e6))}`;

/* A signed-in person in their own browser context, with the Terms accepted. */
async function person(
  browser: Browser,
  request: APIRequestContext,
  name: string,
): Promise<{ page: Page; email: string }> {
  const email = `${name}-${unique()}@writenow.test`;
  const headers = { "x-dev-caller": `USER:dev-${email}:${email}` };
  await request.get(`${API}/v1/me`, { headers });
  await request.patch(`${API}/v1/me`, {
    headers,
    data: { termsAcceptedVersion: "2026-12-01", firstName: name },
  });
  const page = await (await browser.newContext()).newPage();
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Strong123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
  return { page, email };
}

async function writeLetter(page: Page, title: string, text: string): Promise<void> {
  await page.goto("/write");
  await page.getByLabel("Title").fill(title);
  await page.getByRole("textbox", { name: "Letter text" }).click();
  await page.keyboard.type(text);
  await expect(page.getByRole("status").filter({ hasText: /^Saved at/ })).toBeVisible({
    timeout: 10_000,
  });
}

async function share(page: Page, who: string | null, how: RegExp): Promise<void> {
  await page.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Share your letter" });
  if (who === null) await dialog.getByLabel(/Anyone with the link/).check();
  else await dialog.getByLabel("Their email").fill(who);
  await dialog.getByRole("button", { name: "Next" }).click();
  await dialog.getByLabel(how).check();
  await dialog.getByRole("button", { name: "Next" }).click();
  await dialog.getByRole("button", { name: "Next" }).click();
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Shared" })).toBeVisible();
}

test("a sealed letter reaches its reader, who opens it with the code", async ({
  browser,
  request,
}) => {
  const author = await person(browser, request, "Avery");
  const reader = await person(browser, request, "Riley");
  await writeLetter(author.page, "Sealed for Riley", "This stays between us.");
  await share(author.page, reader.email, /Secret code/);
  const code = (await author.page.getByLabel(/^Secret code/).textContent()) ?? "";
  const url = (await author.page.locator("code").textContent()) ?? "";
  await expectAccessible(author.page);
  await reader.page.goto("/inbox");
  await expect(reader.page.getByText("Enter the code to open")).toBeVisible();
  await reader.page.goto(new URL(url).pathname);
  await expect(reader.page.getByRole("heading", { name: "Sealed for Riley" })).toBeVisible();
  await expectAccessible(reader.page);
  await reader.page.getByLabel("Code").fill("WRONGONE");
  await reader.page.getByRole("button", { name: "Open the letter" }).click();
  await expect(reader.page.getByText(/That code does not open this letter/)).toBeVisible();
  await reader.page.getByLabel("Code").fill(code.toLowerCase());
  await reader.page.getByRole("button", { name: "Open the letter" }).click();
  await expect(reader.page.getByText("This stays between us.")).toBeVisible();
  await author.page.goto(new URL(url).pathname);
  await expect(author.page.getByText(/^Opened /)).toBeVisible();
});

test("a public link reads without signing in, and a QR share shows its code image", async ({
  browser,
  request,
}) => {
  const author = await person(browser, request, "Avery");
  await writeLetter(author.page, "Open to all", "Anyone may read this.");
  await share(author.page, null, /^Link/);
  const url = (await author.page.locator("code").textContent()) ?? "";
  expect(new URL(url).pathname).toMatch(/^\/view\//);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(new URL(url).pathname);
  await expect(visitor.getByText("Anyone may read this.")).toBeVisible();
  await expect(visitor.getByText("From Avery")).toBeVisible();
  await expectAccessible(visitor);
  await author.page.getByRole("button", { name: "Done" }).click();
  await expect(author.page.getByRole("heading", { name: "Your letters" })).toBeVisible();
  await author.page
    .getByRole("list", { name: "Letters" })
    .getByRole("link", { name: "Open to all" })
    .dblclick();
  await share(author.page, null, /QR code/);
  const qr = author.page.getByRole("img", { name: "QR code that opens the letter" });
  await expect(qr).toBeVisible();
  await expect
    .poll(() => qr.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
});

test("legacy addresses lead to their new pages", async ({ browser, request }) => {
  const author = await person(browser, request, "Avery");
  await author.page.goto("/profile/inbox");
  await expect(author.page).toHaveURL(/\/inbox$/);
  await author.page.goto("/profile");
  await expect(author.page).toHaveURL(/\/library$/);
  await author.page.goto("/edit/some-letter");
  await expect(author.page).toHaveURL(/\/write\/some-letter$/);
});
