import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { headTags, usePageMeta } from "../../../src/hooks/usePageMeta";
import {
  MARKETING_META,
  OG_IMAGE,
  PRERENDERED_PATHS,
  type PageMeta,
} from "../../../src/routes/pageMeta";

const PRICING: PageMeta = MARKETING_META["/pricing"];

describe("usePageMeta", () => {
  it("sets the title, description and Open Graph tags, updating existing ones", () => {
    const { rerender } = renderHook(
      ({ meta }) => {
        usePageMeta(meta);
      },
      { initialProps: { meta: PRICING } },
    );
    expect(document.title).toBe("WriteNow pricing: Free and Premium");
    expect(
      document.head.querySelector('meta[name="description"]')?.getAttribute("content"),
    ).toContain("three new letters");
    rerender({ meta: MARKETING_META["/faq"] });
    expect(document.head.querySelectorAll('meta[property="og:title"]')).toHaveLength(1);
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute("content")).toBe(
      "WriteNow questions and answers",
    );
    expect(document.head.querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe(
      OG_IMAGE,
    );
  });

  it("describes every marketing page with an absolute Open Graph image", () => {
    expect(PRERENDERED_PATHS).toEqual([
      "/",
      "/how-it-works",
      "/pricing",
      "/stationery",
      "/faq",
      "/contact",
      "/support",
      "/privacy",
      "/terms",
    ]);
    expect(OG_IMAGE.startsWith("https://")).toBe(true);
    expect(headTags(MARKETING_META["/"]).map((tag) => tag.key)).toEqual([
      "description",
      "og:title",
      "og:description",
      "og:image",
      "og:site_name",
      "og:type",
    ]);
  });
});
