import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, postJson } from "../../../src/services/live/http";
import {
  createLiveCatalogService,
  createLiveContactService,
} from "../../../src/services/live/liveCatalogService";
import {
  createMemoryCatalogService,
  createMemoryContactService,
  groupByCategory,
} from "../../../src/services/memory/memoryCatalogService";
import { createPendingServices } from "../../../src/services/pendingServices";
import { memoryStationery } from "../../../test-data/marketing";
import { jsonResponse } from "../support/render";

const API = "https://api.test.writenow.social";

describe("live catalog and contact services", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET the stationery catalog and stats and parse them", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse(200, { categories: [] }))
      .mockResolvedValueOnce(jsonResponse(200, { lettersWritten: 3, lettersShared: 1 }));
    const service = createLiveCatalogService(API);
    await expect(service.stationery()).resolves.toEqual({ categories: [] });
    await expect(service.stats()).resolves.toEqual({ lettersWritten: 3, lettersShared: 1 });
    expect(fetchSpy.mock.calls.map((call) => call[0])).toEqual([
      `${API}/v1/stationery`,
      `${API}/v1/stats`,
    ]);
  });

  it("POSTs a contact message and surfaces API errors", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        jsonResponse(429, { error: { code: "RATE_LIMITED", message: "Slow down.", details: {} } }),
      )
      .mockResolvedValueOnce(new Response("oops", { status: 500 }));
    const contact = createLiveContactService(API);
    const message = { name: "Ada", email: "ada@example.com", message: "Hi" };
    await contact.send(message);
    expect(fetchSpy).toHaveBeenCalledWith(
      `${API}/v1/contact`,
      expect.objectContaining({ method: "POST", body: JSON.stringify(message) }),
    );
    await expect(contact.send(message)).rejects.toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
    });
    await expect(postJson(API, "/v1/contact", message)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("memory catalog and contact services", () => {
  it("group the catalog by category in sort order and serve stats", async () => {
    const catalog = await createMemoryCatalogService().stationery();
    expect(catalog.categories.map((group) => group.category)).toEqual([
      "alphabet",
      "spring-2022",
      "twig-crest",
      "valentines-2022",
    ]);
    const reversed = groupByCategory([...memoryStationery].reverse());
    expect(reversed.find((g) => g.category === "alphabet")?.items.map((i) => i.key)).toEqual([
      "alphabet/A.png",
      "alphabet/B.png",
    ]);
    await expect(createMemoryCatalogService().stats()).resolves.toEqual({
      lettersWritten: 1280,
      lettersShared: 940,
    });
  });

  it("record contact messages on the instance", async () => {
    const contact = createMemoryContactService();
    await contact.send({ name: "Ada", email: "ada@example.com", message: "Hi" });
    expect(contact.sent).toHaveLength(1);
    expect(createMemoryContactService().sent).toHaveLength(0);
  });
});

describe("pending services", () => {
  it("never settle, so prerendered pages show their loading state", async () => {
    const services = createPendingServices();
    const settled = vi.fn();
    void services.catalog.stats().then(settled);
    void services.catalog.stationery().then(settled);
    void services.health.check().then(settled);
    void services.contact.send({ name: "a", email: "a@b.co", message: "m" }).then(settled);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(settled).not.toHaveBeenCalled();
  });
});
