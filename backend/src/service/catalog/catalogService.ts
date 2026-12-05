import { createHash } from "node:crypto";
import { FontSchema, type Font, type FontCatalogResponse } from "../../models/api/fontCatalog";
import type { Stationery, StationeryCatalogResponse } from "../../models/api/stationeryCatalog";
import { StationeryFileSchema, type StationeryFile } from "../../models/stationeryFile";
import { FONT_FILES, STATIONERY_FILES } from "./catalogFiles";

/** The order categories appear in; a category not listed comes after these, by name. */
export const CATEGORY_ORDER = [
  "classics",
  "alphabet",
  "spring-2022",
  "valentines-2022",
  "twig-crest",
  "for-lexie",
];

export interface Catalog {
  stationery: StationeryFile[];
  fonts: Font[];
}

/** Parses the bundled data files; a malformed file fails at load, so it never deploys. */
export function loadCatalog(
  stationery: unknown[] = STATIONERY_FILES,
  fonts: unknown[] = FONT_FILES,
): Catalog {
  return {
    stationery: stationery.map((file) => StationeryFileSchema.parse(file)),
    fonts: fonts.map((file) => FontSchema.parse(file)),
  };
}

const rank = (category: string): number => {
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? CATEGORY_ORDER.length : index;
};

export interface CatalogService {
  stationery(): StationeryCatalogResponse;
  fonts(): FontCatalogResponse;
  /** The design a catalog key names, for the Premium check and legacy keys. */
  byKey(key: string): Stationery | undefined;
  /** A hash of the catalog's content, the version the stationery table records. */
  version(): string;
  files(): StationeryFile[];
}

const withPath = (file: StationeryFile): Stationery => ({
  ...file,
  imagePath: `/stationery/${file.key.split("/").map(encodeURIComponent).join("/")}`,
});

/** The stationery and font catalogs (docs/specs/03-backend.md section 2.4), from the bundled data. */
export function createCatalogService(catalog: Catalog = loadCatalog()): CatalogService {
  const groups = new Map<string, Stationery[]>();
  for (const file of catalog.stationery)
    groups.set(file.category, [...(groups.get(file.category) ?? []), withPath(file)]);
  const stationery: StationeryCatalogResponse = {
    categories: [...groups]
      .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
      .map(([category, items]) => ({
        category,
        items: items.sort((a, b) => a.sortOrder - b.sortOrder),
      })),
  };
  const byKey = new Map(catalog.stationery.map((file) => [file.key, withPath(file)]));
  const fonts: FontCatalogResponse = {
    fonts: [...catalog.fonts].sort((a, b) => a.family.localeCompare(b.family)),
  };
  const version = createHash("sha256")
    .update(JSON.stringify(catalog.stationery))
    .digest("hex")
    .slice(0, 16);
  return {
    stationery: () => stationery,
    fonts: () => fonts,
    byKey: (key) => byKey.get(key),
    version: () => version,
    files: () => catalog.stationery,
  };
}
