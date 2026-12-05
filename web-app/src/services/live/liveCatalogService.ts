import { FontCatalogResponseSchema } from "../../models/editor";
import { PublicStatsResponseSchema, StationeryCatalogResponseSchema } from "../../models/marketing";
import type { CatalogService, ContactService } from "../types";
import { getJson, postJson } from "./http";

export function createLiveCatalogService(apiUrl: string): CatalogService {
  return {
    stationery: () => getJson(apiUrl, "/v1/stationery", StationeryCatalogResponseSchema),
    stats: () => getJson(apiUrl, "/v1/stats", PublicStatsResponseSchema),
    fonts: () => getJson(apiUrl, "/v1/fonts", FontCatalogResponseSchema),
  };
}

export function createLiveContactService(apiUrl: string): ContactService {
  return { send: (request) => postJson(apiUrl, "/v1/contact", request) };
}
