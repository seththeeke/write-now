import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDynamoStationeryDao } from "../../../../src/dao/stationery/dynamoStationeryDao";
import { createInMemoryStationeryDao } from "../../../../src/dao/stationery/inMemoryStationeryDao";
import type { StationeryDao } from "../../../../src/dao/stationery/stationeryDao";
import {
  CATEGORY_ORDER,
  createCatalogService,
  loadCatalog,
} from "../../../../src/service/catalog/catalogService";
import { writeCatalog } from "../../../../src/service/catalog/catalogWriter";
import { createFakeDynamo, FAKE_TABLES } from "../../../support/fakeDynamo";
import { catalogIndex } from "../../../../scripts/catalog-index.mjs";

describe("catalog data", () => {
  const catalog = loadCatalog();

  it("parses all 105 stationery designs and 219 fonts, each pointing at a real file", () => {
    expect(catalog.stationery).toHaveLength(105);
    expect(catalog.fonts).toHaveLength(219);
    for (const design of catalog.stationery) {
      expect(existsSync(`../cdk/assets/stationery/${design.key}`), design.key).toBe(true);
    }
    for (const font of catalog.fonts)
      expect(existsSync(`../web-app/public${font.file}`), font.slug).toBe(true);
    expect(new Set(catalog.stationery.map((design) => design.id)).size).toBe(105);
  });

  it("keeps the generated index in step with data/", () => {
    const index = readFileSync("src/service/catalog/catalogFiles.ts", "utf8");
    const imported = [...index.matchAll(/data\/(stationery|fonts)\/([^"]+\.json)/g)]
      .map((match) => `${match[1] ?? ""}/${match[2] ?? ""}`)
      .sort();
    const files = ["stationery", "fonts"]
      .flatMap((folder) => readdirSync(`data/${folder}`).map((file) => `${folder}/${file}`))
      .sort();
    expect(imported).toEqual(files);
    expect(catalogIndex()).toContain("export const FONT_FILES");
  });

  it("refuses a malformed data file", () => {
    expect(() => loadCatalog([{ id: "x" }], [])).toThrow();
    expect(() =>
      loadCatalog(
        [],
        [{ family: "X", slug: "Bad Slug", category: "HANDWRITING", file: "/fonts/x.woff2" }],
      ),
    ).toThrow();
  });
});

describe("CatalogService", () => {
  const design = (id: string, key: string, category: string, sortOrder: number) => ({
    id,
    key,
    name: id,
    category,
    tier: "FREE" as const,
    orientation: "PORTRAIT" as const,
    sortOrder,
  });
  const service = createCatalogService({
    stationery: [
      design("b", "zzz/b.png", "zzz", 2),
      design("a", "zzz/a b.png", "zzz", 1),
      design("c", "alphabet/A.png", "alphabet", 1),
      design("d", "aaa/d.png", "aaa", 1),
    ],
    fonts: [
      { family: "Zeyada", slug: "zeyada", category: "HANDWRITING", file: "/fonts/zeyada.woff2" },
      { family: "Caveat", slug: "caveat", category: "HANDWRITING", file: "/fonts/caveat.woff2" },
    ],
  });

  it("groups by category in the set order, then unknown ones by name, each by sortOrder", () => {
    expect(service.stationery().categories.map((group) => group.category)).toEqual([
      "alphabet",
      "aaa",
      "zzz",
    ]);
    expect(service.stationery().categories[2]?.items.map((item) => item.id)).toEqual(["a", "b"]);
    expect(service.byKey("zzz/a b.png")?.imagePath).toBe("/stationery/zzz/a%20b.png");
    expect(service.byKey("missing")).toBeUndefined();
    expect(CATEGORY_ORDER[0]).toBe("classics");
  });

  it("sorts fonts by family and versions the stationery by content", () => {
    expect(service.fonts().fonts.map((font) => font.family)).toEqual(["Caveat", "Zeyada"]);
    expect(service.version()).toMatch(/^[0-9a-f]{16}$/);
    expect(createCatalogService().version()).toBe(createCatalogService().version());
  });
});

describe("StationeryDao contract and the catalog writer", () => {
  const implementations: [string, () => StationeryDao][] = [
    [
      "in-memory",
      () =>
        createInMemoryStationeryDao({
          legacy: { id: "legacy", createdTimestamp: "1650000000000", stationaryKey: "old.png" },
        }),
    ],
    [
      "DynamoDB",
      () => {
        const fake = createFakeDynamo(FAKE_TABLES);
        const dao = createDynamoStationeryDao({
          client: () => fake,
          stationeryTable: "stationery",
        });
        void fake.send({
          constructor: { name: "PutCommand" },
          input: {
            TableName: "stationery",
            Item: { id: "legacy", createdTimestamp: "1650000000000", stationaryKey: "old.png" },
          },
        } as never);
        return dao;
      },
    ],
  ];

  it.each(implementations)(
    "%s: upserts every design, keeping legacy attributes",
    async (_name, build) => {
      const dao = build();
      const catalog = createCatalogService({
        stationery: [
          {
            id: "legacy",
            key: "alphabet/A.png",
            name: "Letter A",
            category: "alphabet",
            tier: "FREE",
            orientation: "PORTRAIT",
            sortOrder: 1,
          },
        ],
        fonts: [],
      });
      expect(await writeCatalog(dao, catalog)).toBe(1);
      expect(await dao.get("legacy")).toMatchObject({
        createdTimestamp: "1650000000000",
        stationaryKey: "alphabet/A.png",
        membershipTier: "FREE",
        catalogVersion: catalog.version(),
      });
      expect(await dao.get("nothing")).toBeUndefined();
    },
  );
});
