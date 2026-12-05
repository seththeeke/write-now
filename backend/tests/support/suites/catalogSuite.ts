import { expect, it } from "vitest";
import type { ApiClient } from "../http";

/** `GET /v1/stationery` and `GET /v1/fonts`, the same against the local server and a deployed stage. */
export function stationerySuite(client: () => ApiClient): void {
  it("returns every design grouped by category with served image paths", async () => {
    const reply = await client().request("GET", "/v1/stationery");
    expect(reply.status).toBe(200);
    const body = reply.body as {
      categories: { category: string; items: { imagePath: string; tier: string }[] }[];
    };
    expect(body.categories.map((group) => group.category)).toContain("alphabet");
    const items = body.categories.flatMap((group) => group.items);
    expect(items).toHaveLength(105);
    expect(items.every((item) => item.imagePath.startsWith("/stationery/"))).toBe(true);
  });
}

export function fontSuite(client: () => ApiClient): void {
  it("returns the 219 font families with their files", async () => {
    const reply = await client().request("GET", "/v1/fonts");
    expect(reply.status).toBe(200);
    const fonts = (reply.body as { fonts: { family: string; file: string }[] }).fonts;
    expect(fonts).toHaveLength(219);
    expect(fonts.find((font) => font.family === "La Belle Aurore")?.file).toBe(
      "/fonts/la-belle-aurore.woff2",
    );
  });
}
