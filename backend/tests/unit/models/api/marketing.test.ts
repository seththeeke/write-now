import { describe, expect, it } from "vitest";
import { ContactRequestSchema } from "../../../../src/models/api/contactRequest";
import { PublicStatsResponseSchema } from "../../../../src/models/api/publicStats";
import { StationeryCatalogResponseSchema } from "../../../../src/models/api/stationeryCatalog";

describe("marketing contracts", () => {
  it("parse a stationery catalog grouped by category", () => {
    const catalog = {
      categories: [
        {
          category: "alphabet",
          items: [
            {
              id: "s1",
              key: "alphabet/A.png",
              name: "A",
              category: "alphabet",
              tier: "FREE",
              orientation: "PORTRAIT",
              sortOrder: 1,
              imagePath: "/stationery/alphabet/A.png",
            },
          ],
        },
      ],
    };
    expect(StationeryCatalogResponseSchema.parse(catalog)).toEqual(catalog);
    const bad = structuredClone(catalog);
    (bad.categories[0]?.items[0] as { imagePath: string }).imagePath = "https://elsewhere/a.png";
    expect(StationeryCatalogResponseSchema.safeParse(bad).success).toBe(false);
  });

  it("parse public stats and refuse negative totals", () => {
    expect(PublicStatsResponseSchema.parse({ lettersWritten: 10, lettersShared: 4 })).toEqual({
      lettersWritten: 10,
      lettersShared: 4,
    });
    expect(
      PublicStatsResponseSchema.safeParse({ lettersWritten: -1, lettersShared: 0 }).success,
    ).toBe(false);
  });

  it("validate a contact request, trimming text and bounding the message", () => {
    expect(
      ContactRequestSchema.parse({ name: " Ada ", email: "ada@example.com", message: " Hi " }),
    ).toEqual({ name: "Ada", email: "ada@example.com", message: "Hi" });
    for (const body of [
      { name: "", email: "ada@example.com", message: "Hi" },
      { name: "Ada", email: "not-an-email", message: "Hi" },
      { name: "Ada", email: "ada@example.com", message: "x".repeat(2001) },
    ]) {
      expect(ContactRequestSchema.safeParse(body).success).toBe(false);
    }
  });
});
