import { expect, test } from "@playwright/test";
import { expectMarketingPage, MARKETING_PAGES } from "../support/marketingChecks";

/* Read-only in every stage: the prerendered HTML of each marketing page, then the page in a browser. */
for (const { path, heading } of MARKETING_PAGES) {
  test(`${path} is prerendered with its title and heading, and passes axe`, async ({
    page,
    request,
  }) => {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toMatch(/<title>[^<]*WriteNow[^<]*<\/title>/);
    expect(html).toContain('property="og:image"');
    expect(html).toContain(heading);
    await expectMarketingPage(page, path, heading);
  });
}

test("app paths load the app shell", async ({ request }) => {
  const response = await request.get("/library");
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('<div id="root"></div>');
});
