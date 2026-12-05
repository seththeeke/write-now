import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll } from "../support/accessibility";

const API = "http://localhost:4000";

interface Writer {
  email: string;
  headers: Record<string, string>;
}

/* A fresh writer per test, signed in through the dev form with the Terms already accepted. */
async function signIn(page: Page, request: APIRequestContext): Promise<Writer> {
  const email = `editor-${String(Date.now())}-${String(Math.round(Math.random() * 1e6))}@writenow.test`;
  const headers = { "x-dev-caller": `USER:dev-${email}:${email}` };
  await request.get(`${API}/v1/me`, { headers });
  await request.patch(`${API}/v1/me`, { headers, data: { termsAcceptedVersion: "2026-12-01" } });
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Strong123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
  return { email, headers };
}

const letterText = (page: Page) => page.getByRole("textbox", { name: "Letter text" });
const saved = (page: Page) =>
  expect(page.getByRole("status").filter({ hasText: /^Saved at/ })).toBeVisible({
    timeout: 10_000,
  });

async function storedLetter(request: APIRequestContext, writer: Writer, page: Page) {
  const id = new URL(page.url()).pathname.split("/").pop() ?? "";
  const reply = await request.get(`${API}/v1/letters/${id}`, { headers: writer.headers });
  return (await reply.json()) as {
    title: string;
    fontFamily: string;
    stationeryKey?: string;
    revision: number;
    content: { blocks: Record<string, unknown>[] };
  };
}

test("a new letter autosaves, gains its address, and reads back after a reload", async ({
  page,
  request,
}) => {
  await signIn(page, request);
  await page.goto("/write");
  await expectAccessible(page);
  await page.getByLabel("Title").fill("A letter to Ada");
  await letterText(page).click();
  await page.keyboard.type("Dear Ada, the garden is in bloom.");
  await saved(page);
  await expect(page).toHaveURL(/\/write\/[^/]+$/);
  await expect(page.getByText("7 words")).toBeVisible();
  await page.reload();
  await expect(letterText(page)).toContainText("Dear Ada, the garden is in bloom.");
  await expect(page.getByLabel("Title")).toHaveValue("A letter to Ada");
  await expectNoSidewaysScroll(page);
});

test("every toolbar action reaches the saved letter", async ({ page, request }) => {
  const writer = await signIn(page, request);
  await page.goto("/write");
  await letterText(page).click();
  for (const [index, line] of ["Formatted", "Item", "Step", "Yours, Sam"].entries()) {
    if (index > 0) await page.keyboard.press("Enter");
    await page.keyboard.type(line);
  }
  await expect(page).toHaveURL(/\/write\/[^/]+$/, { timeout: 10_000 });
  const toolbar = page.getByRole("toolbar", { name: "Formatting" });
  const line = (text: string) => letterText(page).getByText(text, { exact: true });
  await line("Item").click();
  await toolbar.getByRole("button", { name: "Bulleted list" }).click();
  await line("Step").click();
  await toolbar.getByRole("button", { name: "Numbered list" }).click();
  await line("Yours, Sam").click();
  await toolbar.getByRole("button", { name: "Closing" }).click();
  await line("Formatted").click({ clickCount: 3 });
  for (const name of ["Bold", "Italic", "Underline", "Strikethrough"]) {
    await toolbar.getByRole("button", { name, exact: true }).click();
  }
  await toolbar.getByLabel("Text size").selectOption("LARGE");
  await toolbar.getByLabel("Ink color").selectOption("INK_BLUE");
  await toolbar.getByLabel("Font for the selection").selectOption("Caveat");
  await toolbar.getByRole("button", { name: "Align center" }).click();
  /* Changes within half a second are one undo step, so the step to undo comes alone. */
  await page.waitForTimeout(700);
  await toolbar.getByRole("button", { name: "Align right" }).click();
  await toolbar.getByRole("button", { name: "Undo" }).click();
  await expect(toolbar.getByRole("button", { name: "Align center" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await toolbar.getByRole("button", { name: "Redo" }).click();
  await toolbar.getByRole("button", { name: "Align center" }).click();
  await saved(page);
  await expect
    .poll(async () => (await storedLetter(request, writer, page)).content.blocks, {
      timeout: 10_000,
    })
    .toEqual([
      {
        type: "paragraph",
        align: "CENTER",
        runs: [
          {
            text: "Formatted",
            bold: true,
            italic: true,
            underline: true,
            strike: true,
            size: "LARGE",
            color: "INK_BLUE",
            font: "Caveat",
          },
        ],
      },
      { type: "list", style: "BULLET", items: [[{ text: "Item" }]] },
      { type: "list", style: "NUMBER", items: [[{ text: "Step" }]] },
      { type: "closing", runs: [{ text: "Yours, Sam" }] },
    ]);
});

test("stationery and the letter font come from the side panel", async ({ page, request }) => {
  const writer = await signIn(page, request);
  await page.goto("/write?stationery=alphabet%2FA.png");
  await letterText(page).click();
  await page.keyboard.type("On new paper");
  await page.getByRole("button", { name: "Stationery and font" }).click();
  const panel = page.getByRole("dialog", { name: "Stationery and font" });
  await panel.getByRole("button", { name: "Letter B" }).click();
  await panel.getByRole("tab", { name: "Font" }).click();
  await panel.getByRole("button", { name: /^Dancing Script/ }).click();
  await expectAccessible(page);
  await panel.getByRole("button", { name: "Close" }).first().click();
  await saved(page);
  const letter = await storedLetter(request, writer, page);
  expect(letter).toMatchObject({ stationeryKey: "alphabet/B.png", fontFamily: "Dancing Script" });
});

test("a conflicting save shows both versions and keeps the one chosen", async ({
  page,
  request,
}) => {
  const writer = await signIn(page, request);
  await page.goto("/write");
  await letterText(page).click();
  await page.keyboard.type("Mine");
  await saved(page);
  const letter = await storedLetter(request, writer, page);
  const id = new URL(page.url()).pathname.split("/").pop() ?? "";
  await request.patch(`${API}/v1/letters/${id}`, {
    headers: writer.headers,
    data: { expectedRevision: letter.revision, title: "Changed elsewhere" },
  });
  await page.keyboard.type(" and more");
  const dialog = page.getByRole("dialog", { name: "This letter changed elsewhere" });
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  await expect(dialog.getByRole("heading", { name: "Saved version" })).toBeVisible();
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Keep my version" }).click();
  await saved(page);
  expect((await storedLetter(request, writer, page)).content.blocks[0]).toMatchObject({
    runs: [{ text: "Mine and more" }],
  });
});

test("offline changes wait on the device and save when back online", async ({
  page,
  request,
  context,
}) => {
  const writer = await signIn(page, request);
  await page.goto("/write");
  await letterText(page).click();
  await page.keyboard.type("Online");
  await saved(page);
  await context.setOffline(true);
  await page.keyboard.type(" then offline");
  await expect(page.getByText("Offline, changes kept on this device")).toBeVisible({
    timeout: 10_000,
  });
  await context.setOffline(false);
  await saved(page);
  expect((await storedLetter(request, writer, page)).content.blocks[0]).toMatchObject({
    runs: [{ text: "Online then offline" }],
  });
});

test("a photo uploads into the letter with a description", async ({ page, request }) => {
  const writer = await signIn(page, request);
  await page.goto("/write");
  await letterText(page).click();
  await page.keyboard.type("With a picture");
  await expect(page).toHaveURL(/\/write\/[^/]+$/, { timeout: 10_000 });
  await page.getByLabel("Choose a photo").setInputFiles({
    name: "pixel.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await expect(page.locator("img[data-attachment-id]")).toBeVisible({ timeout: 10_000 });
  await page.locator("img[data-attachment-id]").click();
  await page.getByLabel("Photo description").fill("One pixel");
  await expect
    .poll(async () => (await storedLetter(request, writer, page)).content.blocks, {
      timeout: 10_000,
    })
    .toContainEqual(expect.objectContaining({ type: "image", alt: "One pixel", size: "MEDIUM" }));
});

test("shortcuts help, distraction-free mode and delete", async ({ page, request }) => {
  await signIn(page, request);
  await page.goto("/write");
  await letterText(page).click();
  await page.keyboard.type("Short-lived");
  await saved(page);
  await page.getByRole("button", { name: "Shortcuts" }).click();
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toContainText(
    "Mod+Alt+C".replace("Mod", process.platform === "darwin" ? "Cmd" : "Ctrl"),
  );
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Shift+F");
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeHidden();
  await expect(page.locator("header")).toBeHidden();
  await page.getByRole("button", { name: "Show controls" }).click();
  await expect(page.getByRole("toolbar", { name: "Formatting" })).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete letter" }).click();
  await expect(page.getByRole("heading", { name: "Your letters" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "No letters yet" })).toBeVisible();
});
