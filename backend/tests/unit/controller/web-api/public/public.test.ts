import { describe, expect, it } from "vitest";
import {
  createPublicRouter,
  deployedPublicRouter,
  handler,
} from "../../../../../src/controller/web-api/public/handler";
import { publicRoutes } from "../../../../../src/controller/web-api/public/publicRoutes";
import { json } from "../../../../../src/controller/web-api/shared/responses";
import { createCatalogService } from "../../../../../src/service/catalog/catalogService";
import { apiEvent, memoryLogger } from "../../../../support/events";

describe("public bundle", () => {
  it("lists the catalog routes as PUBLIC", () => {
    expect(
      publicRoutes.map((route) => `${route.method} ${route.path} ${route.minimumTier}`),
    ).toEqual([
      "GET /v1/stationery PUBLIC",
      "GET /v1/fonts PUBLIC",
      "GET /v1/public/letters/{id} PUBLIC",
    ]);
  });

  it("serves both catalogs, cacheable for an hour", async () => {
    const route = createPublicRouter({
      catalog: createCatalogService(),
      publicLetters: undefined,
      log: memoryLogger().log,
    });
    const stationery = await route(apiEvent("GET /v1/stationery"));
    expect(stationery.headers).toMatchObject({ "cache-control": "public, max-age=3600" });
    expect(
      (JSON.parse(String(stationery.body)) as { categories: { category: string }[] }).categories[0]
        ?.category,
    ).toBe("classics");
    const fonts = await route(apiEvent("GET /v1/fonts"));
    expect((JSON.parse(String(fonts.body)) as { fonts: unknown[] }).fonts).toHaveLength(219);
  });

  it("serves public letters where the stage has them, and 404 where it does not", async () => {
    const event = { ...apiEvent("GET /v1/public/letters/{id}"), pathParameters: { id: "l1" } };
    const without = createPublicRouter({
      catalog: createCatalogService(),
      publicLetters: undefined,
      log: memoryLogger().log,
    });
    expect((await without(event)).statusCode).toBe(404);
    const letter = {
      id: "l1",
      title: "Hi",
      authorName: "Ada",
      content: {
        version: 1 as const,
        blocks: [{ type: "paragraph" as const, align: "LEFT" as const, runs: [] }],
      },
      fontFamily: "Caveat",
      imageUrls: {},
    };
    const withLetters = createPublicRouter({
      catalog: createCatalogService(),
      publicLetters: { get: () => Promise.resolve(letter) },
      log: memoryLogger().log,
    });
    const reply = await withLetters(event);
    expect(JSON.parse(String(reply.body))).toEqual(letter);
    expect(reply.headers).toMatchObject({ "cache-control": "no-store" });
  });

  it("builds the deployed router once, with public letters when the stage has tables", async () => {
    expect(deployedPublicRouter({})).toBe(deployedPublicRouter({}));
    expect((await handler(apiEvent("GET /v1/fonts"))).statusCode).toBe(200);
    expect(json(200, {}).headers).toMatchObject({ "cache-control": "no-store" });
  });
});
