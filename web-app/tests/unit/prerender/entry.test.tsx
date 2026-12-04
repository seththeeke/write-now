/** @vitest-environment node */
import { describe, expect, it } from "vitest";
import { pageDocument, PRERENDERED_PATHS, renderPage } from "../../../src/prerender/entry";
import { outputFile } from "../../../scripts/prerender.mjs";

const SHELL =
  '<!doctype html><html><head><title>WriteNow</title></head><body><div id="root"></div></body></html>';

describe("prerendering", () => {
  it("renders a marketing page's markup with its loading states", async () => {
    const html = await renderPage("/stationery");
    expect(html).toContain("Every design, by collection.");
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("Skip to content");
  });

  it("refuses a page that redirects", async () => {
    await expect(
      renderPage("/", [
        { path: "/", loader: () => Response.redirect("https://writenow.social/x", 302) },
      ]),
    ).rejects.toThrow("/ redirected while prerendering.");
  });

  it("renders the error page for a path that is not a page", async () => {
    await expect(renderPage("/nowhere" as "/")).resolves.toContain("Unexpected Application Error");
  });

  it("writes the title, escaped head tags and markup into the shell", () => {
    const html = pageDocument(SHELL, "/pricing", "<main>x</main>");
    expect(html).toContain("<title>WriteNow pricing: Free and Premium</title>");
    expect(html).toContain(
      '<meta property="og:image" content="https://writenow.social/og/writenow.png" />',
    );
    expect(html).toContain('<div id="root"><main>x</main></div>');
    expect(pageDocument(SHELL.replace("WriteNow", "a"), "/faq", "")).not.toContain(
      "<title>a</title>",
    );
  });

  it("places each page under dist", () => {
    expect(PRERENDERED_PATHS.map(outputFile)).toEqual([
      "index.html",
      "how-it-works/index.html",
      "pricing/index.html",
      "stationery/index.html",
      "faq/index.html",
      "contact/index.html",
      "support/index.html",
      "privacy/index.html",
      "terms/index.html",
    ]);
  });
});
