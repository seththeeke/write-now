import { describe, expect, it } from "vitest";
import {
  createPublicRouter,
  deployedPublicRouter,
  handler,
} from "../../../../../src/controller/web-api/public/handler";
import { publicRoutes } from "../../../../../src/controller/web-api/public/publicRoutes";
import { json } from "../../../../../src/controller/web-api/shared/responses";
import { createCatalogService } from "../../../../../src/service/catalog/catalogService";
import { createInMemoryRateDao } from "../../../../../src/dao/rate/inMemoryRateDao";
import { createInMemoryStatsDao } from "../../../../../src/dao/stats/inMemoryStatsDao";
import { createContactService } from "../../../../../src/service/contact/contactService";
import { createRecordingEmailSender } from "../../../../../src/service/email/emailSender";
import { createRateLimiter } from "../../../../../src/service/rate/rateLimiter";
import { createStatsService } from "../../../../../src/service/stats/statsService";
import { apiEvent, memoryLogger } from "../../../../support/events";

const email = createRecordingEmailSender();
const counting = () => {
  const stats = createStatsService({
    stats: createInMemoryStatsDao(),
    now: Date.now,
    log: memoryLogger().log,
  });
  return {
    stats,
    contact: createContactService({
      email,
      limiter: createRateLimiter(createInMemoryRateDao(), Date.now),
    }),
  };
};

describe("public bundle", () => {
  it("lists the catalog routes as PUBLIC", () => {
    expect(
      publicRoutes.map((route) => `${route.method} ${route.path} ${route.minimumTier}`),
    ).toEqual([
      "GET /v1/stationery PUBLIC",
      "GET /v1/fonts PUBLIC",
      "GET /v1/public/letters/{id} PUBLIC",
      "GET /v1/stats PUBLIC",
      "POST /v1/contact PUBLIC",
    ]);
  });

  it("serves both catalogs, cacheable for an hour", async () => {
    const route = createPublicRouter({
      catalog: createCatalogService(),
      publicLetters: undefined,
      ...counting(),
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
      ...counting(),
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
      ...counting(),
      log: memoryLogger().log,
    });
    const reply = await withLetters(event);
    expect(JSON.parse(String(reply.body))).toEqual(letter);
    expect(reply.headers).toMatchObject({ "cache-control": "no-store" });
  });

  it("builds the deployed router once, with public letters when the stage has tables", async () => {
    expect(() => deployedPublicRouter({})).toThrow("LIBRARY_TABLE is not set.");
    const env = { LIBRARY_TABLE: "t" };
    expect(deployedPublicRouter(env)).toBe(deployedPublicRouter(env));
    expect((await handler(apiEvent("GET /v1/fonts"))).statusCode).toBe(200);
    expect(json(200, {}).headers).toMatchObject({ "cache-control": "no-store" });
  });

  it("serves the running totals, cacheable for an hour, and takes contact messages", async () => {
    const deps = counting();
    await deps.stats.record("lettersCreated");
    const route = createPublicRouter({
      catalog: createCatalogService(),
      publicLetters: undefined,
      ...deps,
      log: memoryLogger().log,
    });
    const stats = await route(apiEvent("GET /v1/stats"));
    expect(JSON.parse(String(stats.body))).toEqual({ lettersWritten: 1, lettersShared: 0 });
    expect(stats.headers).toMatchObject({ "cache-control": "public, max-age=3600" });
    const contact = await route({
      ...apiEvent("POST /v1/contact"),
      body: JSON.stringify({ name: "Ada", email: "ada@example.test", message: "Hi" }),
    });
    expect(contact.statusCode).toBe(204);
    expect(email.sent.at(-1)?.text).toContain("ada@example.test");
    const invalid = await route({
      ...apiEvent("POST /v1/contact"),
      body: JSON.stringify({ name: "" }),
    });
    expect(invalid.statusCode).toBe(400);
  });
});
